import { useEffect, useState } from 'react'
import { loadFoundationStatus } from '../api/health'
import type { FoundationStatus } from '../api/health'
import type { StaffIdentity } from '../api/auth'

interface DashboardCard {
  key: string
  title: string
  description: string
  view: string
  permission: string | null
  requiredPermissions?: string[]
  anyOf?: string[]
  actionLabel: string
}

interface DashboardOverviewProps {
  identity: StaffIdentity
  onViewChange: (view: string) => void
}

function uniqueCodes(values: (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))]
}

function hasPermission(permissions: string[], required: string | null | undefined): boolean {
  if (!required) return true
  return permissions.includes(required)
}

function hasAnyOfPermission(permissions: string[], anyOf: string[] | undefined): boolean {
  if (!anyOf) return true
  return anyOf.some((p) => permissions.includes(p))
}

export default function DashboardOverview({
  identity,
  onViewChange,
}: DashboardOverviewProps) {
  const [status, setStatus] = useState<FoundationStatus | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const permissions = identity.permissions
  const roleCodes = uniqueCodes(identity.bindings.map((binding) => binding.role_code))
  const facilityCodes = uniqueCodes(identity.facilities.map((facility) => facility.code))
  const connected = status?.api === 'reachable' && status.database === 'connected'

  const cards: DashboardCard[] = [
    {
      key: 'patient-registry',
      title: 'Patient registry',
      description:
        'Register and find assigned synthetic patient records within your facility. No real patient details or contacts.',
      view: 'patients',
      permission: null,
      anyOf: ['patient.read', 'patient.register'],
      actionLabel: 'Open patient registry',
    },
    {
      key: 'eligibility-consent',
      title: 'Eligibility & consent',
      description:
        'Record eligibility checks and consent events for assigned patients. Synthetic adult records only.',
      view: 'eligibility',
      permission: null,
      anyOf: ['eligibility.record', 'consent.record', 'consent.read'],
      actionLabel: 'Open eligibility & consent',
    },
    {
      key: 'pregnancy-anc',
      title: 'Pregnancy & ANC',
      description:
        'Manage pregnancy episodes, dating revisions, appointments and controlled transfers for assigned patients.',
      view: 'patients',
      permission: 'pregnancy.read',
      actionLabel: 'Open pregnancy & ANC workflows',
    },
    {
      key: 'facility-administration',
      title: 'Facility administration',
      description:
        'Provision accounts, manage facility memberships and create role bindings for authorized staff.',
      view: 'admin',
      permission: null,
      anyOf: ['account.provision', 'membership.manage', 'role.delegate'],
      actionLabel: 'Open administration',
    },
    {
      key: 'clinical-content',
      title: 'Clinical content',
      description:
        'Review synthetic clinical content templates and versions. D07 clinical sign-off and dispatch remain disabled.',
      view: 'content',
      permission: 'content.read',
      actionLabel: 'Open clinical content',
    },
    {
      key: 'messaging-operations',
      title: 'Messaging operations',
      description:
        'View held messaging candidates, policies, budgets and synthetic capacity. No SMS submission is authorized.',
      view: 'messaging',
      permission: null,
      anyOf: ['message.read', 'message.ops'],
      actionLabel: 'Open messaging operations',
    },
    {
      key: 'facility-transfers',
      title: 'Facility transfers',
      description:
        'Review incoming and outgoing synthetic transfer requests. D04/D09 live transfer authority remains unresolved.',
      view: 'transfers',
      permission: null,
      anyOf: ['transfer.initiate', 'transfer.accept', 'transfer.cancel'],
      actionLabel: 'Open facility transfers',
    },
  ]

  const visibleCards = cards.filter(
    (card) => hasPermission(permissions, card.permission) && hasAnyOfPermission(permissions, card.anyOf),
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadFoundationStatus(controller.signal)
      .then((nextStatus) => {
        if (!controller.signal.aborted) {
          setStatus(nextStatus)
          setError(null)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Foundation services are unavailable. Check your local API and database setup.')
          setStatus(null)
        }
      })
    return () => controller.abort()
  }, [attempt])

  function checkAgain() {
    setStatus(null)
    setError(null)
    setAttempt((value) => value + 1)
  }

  function openCard(view: string) {
    onViewChange(view)
  }

  return (
    <section className="dashboard-overview content-width" aria-labelledby="dashboard-title">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-kicker">Personalized dashboard</p>
          <h1 id="dashboard-title">Welcome back, {identity.display_name}</h1>
          <p className="dashboard-intro">
            Your authorized roles, facilities and permissions determine which modules are visible.
            All data is synthetic development data only.
          </p>
        </div>
        <div className="dashboard-identity">
          <article className="identity-card" aria-labelledby="identity-name">
            <h3 id="identity-name">Staff identity</h3>
            <dl>
              <dt>Name</dt>
              <dd>{identity.display_name}</dd>
              <dt>User ID</dt>
              <dd>{identity.user_id}</dd>
              <dt>State</dt>
              <dd>{identity.state}</dd>
            </dl>
          </article>
          <article className="identity-card" aria-labelledby="identity-roles">
            <h3 id="identity-roles">Authorized roles</h3>
            <div className="badge-list">
              {roleCodes.length > 0
                ? roleCodes.map((code) => (
                    <span className="role-badge" key={`role-${code}`}>
                      {code}
                    </span>
                  ))
                : <span className="empty-badge">No roles assigned</span>}
            </div>
          </article>
          <article className="identity-card" aria-labelledby="identity-facilities">
            <h3 id="identity-facilities">Authorized facilities</h3>
            <div className="badge-list">
              {facilityCodes.length > 0
                ? facilityCodes.map((code) => (
                    <span className="facility-badge" key={`facility-${code}`}>{code}</span>
                  ))
                : <span className="empty-badge">No facilities assigned</span>}
            </div>
          </article>
          <article className="identity-card" aria-labelledby="identity-permissions">
            <h3 id="identity-permissions">Actual permissions</h3>
            <div className="badge-list">
              {permissions.length > 0
                ? permissions.map((permission) => (
                    <span className="permission-badge" key={`perm-${permission}`}>
                      {permission}
                    </span>
                  ))
                : <span className="empty-badge">No permissions assigned</span>}
            </div>
          </article>
        </div>
      </div>

      <section className="dashboard-cards-section" aria-labelledby="dashboard-cards-title">
        <div className="dashboard-section-header">
          <div>
            <p className="dashboard-kicker">Authorized modules</p>
            <h2 id="dashboard-cards-title">Available actions</h2>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={checkAgain}
            disabled={!status}
          >
            {status ? 'Refresh status' : 'Checking services…'}
          </button>
        </div>

        {error ? (
          <p className="dashboard-error" role="alert">{error}</p>
        ) : null}

        <div className="dashboard-card-grid">
          {visibleCards.length === 0 ? (
            <article className="dashboard-empty" aria-live="polite">
              <p>No modules are authorized for your role and facility assignments.</p>
              <p>Contact your administrator if you expect access to additional areas.</p>
            </article>
          ) : (
            visibleCards.map((card) => (
              <article
                key={card.key}
                className="dashboard-card"
                aria-labelledby={`card-title-${card.key}`}
              >
                <div className="card-body">
                  <h3 id={`card-title-${card.key}`}>{card.title}</h3>
                  <p>{card.description}</p>
                </div>
                <footer className="card-footer">
                  <span className="card-state">
                    {connected ? 'Available' : 'Service check pending'}
                  </span>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => openCard(card.view)}
                    disabled={!connected}
                  >
                    {card.actionLabel}
                  </button>
                </footer>
              </article>
            ))
          )}
        </div>

        {!status && !error && (
          <p className="dashboard-note">Checking foundation services…</p>
        )}
        {status && !error && (
          <p className="dashboard-note">
            {connected
              ? 'Frontend, API and database are connected. Foundation services are ready.'
              : 'A development service is unavailable. Check your local API and database setup, then try again.'}
          </p>
        )}
      </section>
    </section>
  )
}
