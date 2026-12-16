import { useEffect, useState } from 'react'
import { logout } from '../api/auth'
import type { StaffIdentity } from '../api/auth'
import { hasAdminPermission } from '../api/admin'
import AdminPanel from './AdminPanel'
import BrandMark from './BrandMark'
import PatientRegistry from './PatientRegistry'
import EligibilityConsent from './EligibilityConsent'
import TransferManagement from './TransferManagement'
import ClinicalContent from './ClinicalContent'
import MessagingOverview from './MessagingOverview'
import DashboardOverview from './DashboardOverview'

interface StaffShellProps {
  identity: StaffIdentity
  onSignedOut: () => void
}

type ShellView = 'overview' | 'admin' | 'patients' | 'eligibility' | 'transfers' | 'content' | 'messaging'

function uniqueCodes(values: (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))]
}

interface NavItem {
  key: ShellView
  label: string
  permissions: string[]
  anyOf?: boolean
  group: 'care' | 'operations' | 'administration'
}

const NAV_ITEMS: NavItem[] = [
  { key: 'patients', label: 'Patient registry', permissions: ['patient.read', 'patient.register'], anyOf: true, group: 'care' },
  { key: 'eligibility', label: 'Eligibility & consent', permissions: ['eligibility.record', 'consent.record', 'consent.read'], anyOf: true, group: 'care' },
  { key: 'transfers', label: 'Facility transfers', permissions: ['transfer.initiate', 'transfer.accept', 'transfer.cancel'], anyOf: true, group: 'care' },
  { key: 'messaging', label: 'Messaging operations', permissions: ['message.read', 'message.ops'], anyOf: true, group: 'operations' },
  { key: 'content', label: 'Clinical content', permissions: ['content.read'], anyOf: false, group: 'operations' },
  { key: 'admin', label: 'Administration', permissions: ['account.provision', 'membership.manage', 'role.delegate'], anyOf: true, group: 'administration' },
]

export default function StaffShell({ identity, onSignedOut }: StaffShellProps) {
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [view, setView] = useState<ShellView>('overview')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const showAdmin = hasAdminPermission(identity.permissions)

  useEffect(() => {
    if (!mobileMenuOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen])

  function handleBackdropClick() {
    setMobileMenuOpen(false)
  }

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    setSignOutError(null)
    try {
      await logout()
      onSignedOut()
    } catch {
      setSignOutError('Sign-out could not be completed. Try again.')
    } finally {
      setSigningOut(false)
    }
  }

  const navItems = NAV_ITEMS.filter((item) => {
    if (item.key === 'admin' && !showAdmin) return false
    if (item.anyOf) return item.permissions.some((p) => identity.permissions.includes(p))
    return item.permissions.every((p) => identity.permissions.includes(p))
  })

  const groups = navItems.reduce<
    Record<string, NavItem[]>
  >((acc, item) => {
    acc[item.group] = acc[item.group] || []
    acc[item.group].push(item)
    return acc
  }, {} as Record<string, NavItem[]>)

  const groupLabels: Record<string, string> = {
    care: 'Care workflows',
    operations: 'Operations',
    administration: 'Administration',
  }

  function handleNavItem(view: string) {
    setView(view as ShellView)
    setMobileMenuOpen(false)
  }

  async function handleSignOutWithMenu() {
    setMobileMenuOpen(false)
    await handleSignOut()
  }

  const roleCodes = uniqueCodes(identity.bindings.map((binding) => binding.role_code))
  const facilityCodes = uniqueCodes(identity.facilities.map((facility) => facility.code))

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#overview" aria-label="TUNZA home">
            <span className="brand-mark">
              <BrandMark />
            </span>
            <span>
              <strong>TUNZA</strong>
              <small>by Zest Technologies</small>
            </span>
          </a>
          <button
            type="button"
            className="mobile-menu-button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="main-nav"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span className="hamburger" aria-hidden="true" />
          </button>
          <nav
            id="main-nav"
            aria-label="Main navigation"
            className={`main-nav ${mobileMenuOpen ? 'is-open' : ''}`}
          >
            {Object.entries(groups).map(([groupKey, items]) => (
              <div key={groupKey} className="nav-group">
                <p className="nav-group-label">{groupLabels[groupKey]}</p>
                {items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={view === item.key ? 'page' : undefined}
                    className={`nav-link ${view === item.key ? 'is-active' : ''}`}
                    onClick={() => handleNavItem(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ))}
            <button
              type="button"
              aria-current={view === 'overview' ? 'page' : undefined}
              className={`nav-link ${view === 'overview' ? 'is-active' : ''}`}
              onClick={() => handleNavItem('overview')}
            >
              Overview
            </button>
          </nav>
          <div className="user-cluster">
            <span className="user-summary">
              <span className="user-name">{identity.display_name}</span>
              <span className="badge-row">
                {roleCodes.map((code) => (
                  <span className="role-badge" key={`role-${code}`}>
                    {code}
                  </span>
                ))}
                {facilityCodes.map((code) => (
                  <span className="facility-badge" key={`facility-${code}`}>
                    {code}
                  </span>
                ))}
              </span>
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={handleSignOutWithMenu}
              disabled={signingOut}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
        {signOutError ? (
          <span className="signout-error" role="alert">
            {signOutError}
          </span>
        ) : null}
      </header>

      {mobileMenuOpen && (
        <div className="nav-backdrop" onClick={handleBackdropClick} aria-hidden="true" />
      )}

      <main id="main-content">
        {view === 'messaging' ? (
          <MessagingOverview identity={identity} />
        ) : view === 'content' ? (
          <ClinicalContent identity={identity} />
        ) : view === 'transfers' ? (
          <TransferManagement identity={identity} />
        ) : view === 'patients' ? (
          <PatientRegistry identity={identity} />
        ) : view === 'eligibility' ? (
          <EligibilityConsent identity={identity} />
        ) : view === 'admin' ? (
          <AdminPanel identity={identity} />
        ) : (
          <DashboardOverview identity={identity} onViewChange={handleNavItem} />
        )}
      </main>

      <footer className="site-footer content-width">
        <span>
          <strong>TUNZA</strong> · A Zest Technologies project
        </span>
        <span>Synthetic development data only</span>
      </footer>
    </div>
  )
}
