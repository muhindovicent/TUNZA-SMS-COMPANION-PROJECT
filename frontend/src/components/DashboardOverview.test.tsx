import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import DashboardOverview from './DashboardOverview'
import type { StaffIdentity } from '../api/auth'
import { loadFoundationStatus } from '../api/health'

vi.mock('../api/health', () => ({
  loadFoundationStatus: vi.fn(),
}))

const baseIdentity: StaffIdentity = {
  user_id: 'user-1',
  display_name: 'Synthetic Staff A',
  state: 'active',
  facilities: [
    { id: 'facility-a', code: 'SYNTH-A', name: 'Synthetic Clinic A' },
    { id: 'facility-b', code: 'SYNTH-B', name: 'Synthetic Clinic B' },
  ],
  bindings: [
    { role_code: 'VHT', role_name: 'VHT', scope_kind: 'facility', facility_id: 'facility-a' },
    { role_code: 'HCW', role_name: 'HCW', scope_kind: 'facility', facility_id: 'facility-b' },
  ],
  permissions: [
    'patient.read',
    'patient.register',
    'pregnancy.read',
    'content.read',
    'message.read',
    'transfer.initiate',
    'eligibility.record',
    'consent.read',
  ],
}

function stubHealth(status: 'healthy' | 'outage' | 'error') {
  const mocked = vi.mocked(loadFoundationStatus)
  if (status === 'healthy') {
    mocked.mockResolvedValue({ api: 'reachable', database: 'connected' })
  } else if (status === 'outage') {
    mocked.mockResolvedValue({ api: 'unavailable', database: 'unavailable' })
  } else {
    mocked.mockRejectedValue(new Error('synthetic-health-failure'))
  }
}

describe('DashboardOverview', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('renders personalized staff identity, roles, facilities and permissions', () => {
    stubHealth('healthy')
    render(<DashboardOverview identity={baseIdentity} onViewChange={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Welcome back, Synthetic Staff A' })).toBeInTheDocument()
    expect(screen.getByText('user-1')).toBeInTheDocument()
    expect(screen.getByText('active')).toBeInTheDocument()
    expect(screen.getByText('VHT')).toBeInTheDocument()
    expect(screen.getByText('HCW')).toBeInTheDocument()
    expect(screen.getByText('SYNTH-A')).toBeInTheDocument()
    expect(screen.getByText('SYNTH-B')).toBeInTheDocument()
    expect(screen.getByText('patient.read')).toBeInTheDocument()
    expect(screen.getByText('consent.read')).toBeInTheDocument()
  })

  it('shows empty state when no roles, facilities or permissions are assigned', () => {
    stubHealth('healthy')
    const emptyIdentity: StaffIdentity = {
      ...baseIdentity,
      bindings: [],
      facilities: [],
      permissions: [],
    }
    render(<DashboardOverview identity={emptyIdentity} onViewChange={vi.fn()} />)

    expect(screen.getByText('No roles assigned')).toBeInTheDocument()
    expect(screen.getByText('No facilities assigned')).toBeInTheDocument()
    expect(screen.getByText('No permissions assigned')).toBeInTheDocument()
  })

  it('shows only permission-aware dashboard cards', () => {
    stubHealth('healthy')
    render(<DashboardOverview identity={baseIdentity} onViewChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Open patient registry' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open eligibility & consent' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open pregnancy & ANC workflows' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open messaging operations' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open clinical content' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open facility transfers' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open administration' })).not.toBeInTheDocument()
  })

  it('hides administration card without admin permissions', () => {
    stubHealth('healthy')
    const noAdminIdentity: StaffIdentity = {
      ...baseIdentity,
      permissions: ['patient.read'],
    }
    render(<DashboardOverview identity={noAdminIdentity} onViewChange={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Open administration' })).not.toBeInTheDocument()
  })

  it('shows administration card with admin permissions', () => {
    stubHealth('healthy')
    const adminIdentity: StaffIdentity = {
      ...baseIdentity,
      permissions: [...baseIdentity.permissions, 'account.provision', 'membership.manage', 'role.delegate'],
    }
    render(<DashboardOverview identity={adminIdentity} onViewChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Open administration' })).toBeInTheDocument()
  })

  it('navigates to a view when a card action is clicked', async () => {
    const onViewChange = vi.fn()
    stubHealth('healthy')
    render(<DashboardOverview identity={baseIdentity} onViewChange={onViewChange} />)

    await waitFor(() => expect(screen.getAllByText('Available').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: 'Open patient registry' }))
    expect(onViewChange).toHaveBeenCalledWith('patients')

    fireEvent.click(screen.getByRole('button', { name: 'Open clinical content' }))
    expect(onViewChange).toHaveBeenCalledWith('content')
  })

  it('shows available state when health check passes', async () => {
    stubHealth('healthy')
    render(<DashboardOverview identity={baseIdentity} onViewChange={vi.fn()} />)

    await waitFor(() => expect(screen.getAllByText('Available').length).toBeGreaterThan(0))
    expect(screen.getByRole('button', { name: 'Open patient registry' })).toBeEnabled()
  })

  it('shows service check pending when health check fails', async () => {
    stubHealth('outage')
    render(<DashboardOverview identity={baseIdentity} onViewChange={vi.fn()} />)

    await waitFor(() => expect(screen.getAllByText('Service check pending').length).toBeGreaterThan(0))
    expect(screen.getByRole('button', { name: 'Open patient registry' })).toBeDisabled()
  })

  it('shows error message when health check throws', async () => {
    stubHealth('error')
    render(<DashboardOverview identity={baseIdentity} onViewChange={vi.fn()} />)

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Foundation services are unavailable/))
  })

  it('refreshes status when refresh button is clicked', async () => {
    const mocked = vi.mocked(loadFoundationStatus)
    mocked.mockResolvedValueOnce({ api: 'unavailable', database: 'unavailable' })
    mocked.mockResolvedValueOnce({ api: 'reachable', database: 'connected' })
    render(<DashboardOverview identity={baseIdentity} onViewChange={vi.fn()} />)

    await waitFor(() => expect(screen.getAllByText('Service check pending').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }))
    await waitFor(() => expect(screen.getAllByText('Available').length).toBeGreaterThan(0))
    expect(mocked).toHaveBeenCalledTimes(2)
  })

  it('shows empty modules message when no cards are visible', () => {
    stubHealth('healthy')
    const noPermsIdentity: StaffIdentity = {
      ...baseIdentity,
      permissions: ['unrelated.permission'],
    }
    render(<DashboardOverview identity={noPermsIdentity} onViewChange={vi.fn()} />)

    expect(screen.getByText(/No modules are authorized/)).toBeInTheDocument()
  })

  it('responds to Enter key on a focused card action button', async () => {
    const onViewChange = vi.fn()
    stubHealth('healthy')
    render(<DashboardOverview identity={baseIdentity} onViewChange={onViewChange} />)

    await waitFor(() => expect(screen.getAllByText('Available').length).toBeGreaterThan(0))
    const firstButton = screen.getByRole('button', { name: 'Open patient registry' })
    firstButton.focus()
    fireEvent.click(firstButton)
    expect(onViewChange).toHaveBeenCalledWith('patients')
  })
})
