# TUNZA — Maternal Health SMS Companion

**A Zest Technologies project**

TUNZA is a proposed maternal-health communication and care-coordination system. It is designed to help participating healthcare teams register consenting adult participants, coordinate antenatal care (ANC), and deliver clinically approved, pregnancy-stage-appropriate SMS information.

**Feature-branch milestone: Phase 5B — durable synthetic message scheduling.** Assigned staff can persist idempotent weekly/reminder candidates, inspect explicit holds and revalidate current facts. Operations can inspect redacted scheduling metadata, pause scopes and exercise synthetic budget caps. All work remains dispatch-ineligible while clinical, contact, timing and sending-policy decisions are unresolved. See the [Phase 5B implementation guide](docs/phase-5b-durable-scheduling.md).

**Start here:** [Phase 1A setup and verification guide](docs/phase-1a-foundation.md) · [Phase 1B-1 authentication guide](docs/phase-1b-1-authentication.md).

**Automated checks:** [CI verification guide](docs/ci-verification.md) · [GitHub Actions runs](https://github.com/muhindovicent/TUNZA-SMS-COMPANION-PROJECT/actions/workflows/ci.yml).

## Proposed pilot hospitals

- **St. Paul's Hospital Kasese**
- **Mt St Mary's Hospital Kasese**

These are the proposed pilot facilities. Listing them here does not assert an executed facility agreement or approval to operate.

## Objectives

- Support adult pregnancy registration, versioned consent, and safe withdrawal.
- Coordinate facility-confirmed ANC appointments and recorded attendance.
- Deliver independently reviewed English and Luganda weekly educational messages.
- Track submission, provider-reported delivery, failures, and follow-up work.
- Provide facility- and assignment-scoped staff dashboards.
- Demonstrate inbound replies, STOP, and controlled escalation workflows in the SMS sandbox.
- Establish auditable privacy, access, and messaging controls.
- Prepare for future postnatal expansion without implementing postnatal functionality now.

TUNZA supports communication and coordination; it is not an automated diagnosis or emergency-response service.

## Technology stack

| Layer | Planned technology |
| --- | --- |
| Frontend | React with TypeScript |
| Backend | Python Flask, modular application factory and blueprints |
| Database | PostgreSQL, SQLAlchemy, Alembic |
| Messaging | Africa's Talking sandbox through a provider adapter |
| Scheduling | Separate supervised Python worker backed by durable PostgreSQL records |
| Authentication | Server-side sessions, CSRF protection, privileged-role MFA |

The proposed architecture is a modular monolith. PostgreSQL-backed scheduling avoids an initial Redis/Celery operating dependency while retaining a path to additional infrastructure when measurements justify it.

## Documentation

Start with the [draft documentation index](docs/README.md).

| Document | Purpose |
| --- | --- |
| [Phase 1A setup](docs/phase-1a-foundation.md) | Local installation, environment variables, health API, migrations and tests |
| [Phase 1B CI checkpoint](docs/ci-verification.md) | Automated frontend/backend checks, disposable PostgreSQL and run inspection |
| [Phase 1B-1 authentication](docs/phase-1b-1-authentication.md) | Staff login, sessions, CSRF, rate limiting, RBAC and facility isolation |
| [Phase 5A clinical content](docs/phase-5a-clinical-content.md) | Synthetic author/reviewer lifecycle, exact digest, publication and suspension |
| [Phase 5B durable scheduling](docs/phase-5b-durable-scheduling.md) | Durable held occurrences/preparations, safe operations metadata and synthetic capacity controls |
| [Requirements](docs/requirements.md) | Recorded v1.1 mapping, MVP boundaries, acceptance identifiers |
| [Architecture](docs/architecture.md) | Components, module boundaries, deployments, design decisions |
| [Database schema and ERD](docs/database-schema.md) | Entities, relationships, keys, constraints, data dictionary |
| [Role-based permissions](docs/role-based-permissions.md) | Dashboard access and precise proposed permission matrix |
| [REST API specifications](docs/api-specifications.md) | Contracts, validation, authentication, concurrency, errors |
| [SMS workflows](docs/sms-workflows.md) | Scheduling, approval, opt-out, provider events, recovery |
| [Security and consent](docs/security-and-consent.md) | Database isolation, consent, audit, recovery controls |
| [Implementation roadmap](docs/implementation-roadmap.md) | Sequential milestones and measurable acceptance criteria |
| [Unresolved decisions](docs/unresolved-decisions.md) | Decisions requiring source verification or stakeholder approval |

The earlier [technical implementation plan](TECHNICAL_IMPLEMENTATION_PLAN.md) is retained as the historical baseline. The documents under `docs/` are a **draft refinement**, not a claim that unresolved clinical or operational decisions have been approved.

## Development boundary

This milestone includes staff authentication, the synthetic registry, consent, pregnancy dating history, ANC bookings, opt-in fixture transfers, auditable pregnancy completion, synthetic content management and durable held-message scheduling. Clinical policy decisions remain unresolved; content accepts only labelled placeholders with no substitutions, and completion accepts no clinical outcomes. Budget reservations are synthetic capacity tests; SMS submission and postnatal enrolment remain unavailable. Transfers remain disabled by default and isolated from the standard runtime. Sign-in accounts are staff-provisioned; there is no public self-registration. See the setup guides for local installation. A staging frontend is deployed on Vercel; production backend infrastructure has not been provisioned or verified, and no production deployment has been performed. Do not add credentials, provider API keys, production exports, real patient information, or unreviewed clinical content to source control. Development and sandbox exercises must use synthetic patient data exclusively.

Postnatal workflows, minors' enrolment, live two-way SMS, and live emergency escalation require separate approval and are outside the current implementation authorization.

## Production deployment (frontend)

**Current staging frontend:** https://tunza-staging.vercel.app

This is the Vercel-hosted staging application. The GitHub repository URL is the source-code repository, not a website deployment URL. Do not use an unpurchased custom domain as the public application address.

**Deployable unit:** `frontend/` directory.
**Build command:** `npm run build`
**Output directory:** `dist`
**Framework:** Vite (SPA)

### Vercel
A `vercel.json` at the repository root configures the project:
- `rootDirectory`: `frontend`
- `buildCommand`: `npm run build`
- `outputDirectory`: `dist`
- SPA routing fallback: all non-API paths rewrite to `/index.html`
- Explicit `/api/:path*` rewrite placed **before** the SPA fallback, so API calls are not swallowed by the SPA route. Its destination is a placeholder (`REPLACE-WITH-VERIFIED-BACKEND-ORIGIN`) and **must** be replaced with the verified production backend origin before production deployment. No backend URL is invented or hardcoded.
- Security headers: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`

Set the Vercel project root directory to `frontend` (or rely on `vercel.json`). Connect the repository and deploy a preview before production.

### API base URL (do not set against an unverified backend)
The only public frontend variable is `VITE_API_BASE_URL` (see `.env.example`). It defaults to `/api/v1`, i.e. same-origin relative to the frontend host.

- **Do not** set `VITE_API_BASE_URL` to a production backend URL unless that backend endpoint is reachable and verified.
- Do not commit `.env`; provide `VITE_API_BASE_URL` through the hosting provider's environment variables only.
- Never place secrets, provider API keys, or credentials in frontend variables (`VITE_*` prefixes are inlined into the browser bundle).

### /api rewrite
`vercel.json` rewrites `/api/:path*` to the project's configured Tunza staging
backend on Render (`https://tunza-api-staging-1ogo.onrender.com/api/:path*`),
placed **before** the SPA fallback so API calls are not swallowed by the SPA
route. This is a **staging** backend; it is not a production deployment target.
Configure the production API URL only after the actual production backend
endpoint is verified. Do not deploy the frontend against a nonexistent or
unverified backend URL.

### Session cookie, CSRF and same-origin compatibility
The frontend sends session cookies with `credentials: 'same-origin'` and includes an `X-CSRF-Token` header on mutating requests (obtained from `/auth/csrf`). It expects the API on the **same origin** as the frontend.

- If the frontend and backend share one origin (recommended), session cookies and CSRF work without changes.
- If the frontend is served from a different origin than the backend, the backend must add CORS (`Access-Control-Allow-Origin` reflecting the frontend origin, `Access-Control-Allow-Credentials: true`, and allow the `X-CSRF-Token` and `Content-Type` headers) before the frontend can authenticate. The backend currently enforces same-origin session authentication and does not configure cross-origin sharing.
- HTTPS is required in production; the hosting provider terminates TLS. The frontend must not mark session cookies as secure over an insecure connection.

### Verified state
The frontend build, typecheck, lint and test suite pass on this branch against the local backend contracts (all API clients use the `/api/v1` prefix mounted by the backend). No production backend infrastructure has been provisioned or verified for this repository, so no production API URL is configured and no production deployment has been performed.
