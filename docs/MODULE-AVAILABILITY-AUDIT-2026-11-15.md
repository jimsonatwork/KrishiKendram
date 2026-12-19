# KrishiKendram — Module Availability Audit
**Checkpoint:** 2026-11-15 22:30 IST
**Scope:** Existing functional pages, canonical Registry modules, route/navigation exposure, and planned modules not yet available.

## Availability is part of completion
A module is not complete merely because a backend controller, database model, or React page exists. The acceptance contract includes: registered ownership in the Central Registry; active lifecycle and dependencies; a working authenticated route; appropriate user navigation; role/permission enforcement; feature-off behavior; complete workflows; and tests proving allowed and denied access. No empty placeholder page or misleading navigation entry counts as availability.

## Existing user-facing workspaces
| Workspace | Current route | Registry owner | Availability notes |
|---|---|---|---|
| Farms | `/app/farms` | `farms` | Farm lifecycle and selection workspace. Farm Assets and Farm Records are embedded sub-workflows here. |
| Farm Assets / Equipment / Resources | `/app/farms` | `farms` | Embedded in FarmsPage; merge, split and lease panels are present. Not a separate top-level route. |
| Farm Records | `/app/farms` | `farms` | Embedded append-only operational record workflow. Not ordinary editable CRUD. |
| Crops | `/app/crops` | `farms` | Separate page; Crop resource currently belongs to the Farms Registry module. |
| Livestock / Veterinary | `/app/livestock` | `livestock` | Separate page; livestock records are currently embedded in this workspace. Full veterinary breadth remains due. |
| Inventory | `/app/inventory` | `inventory` | Separate page; full lots, reservations, transfers, returns and valuation lifecycle remains due. |
| Finance / Accounting | `/app/finance` | `finance` | Separate farm ledger page; Marketplace commercial finance is a distinct linked workspace. |
| Marketplace | `/app/marketplace` | `marketplace` | Provider/seller and commercial workflows. |
| Shop | `/app/shop` | `marketplace` | Separate shopper experience; intentionally a Marketplace child, not a second stock/finance source of truth. |
| Notifications / Alerts | `/app/notifications` | `notifications` | In-app workspace; external delivery adapters remain integration dependencies. |
| Reports / Analytics | `/app/reports` | `reports` | Separate reports workspace; role/date/export/performance acceptance remains. |
| AI Intake | `/app/intake` | `platform` | Current capture page is exposed, but the full AI Intake/Agent Runtime remains a separate incomplete workstream. |
| Organizations | `/app/organizations` | `platform` | User/account sub-workspace. |
| My Profile | `/app/profile` | `platform` | Added in Gate 2; contact identifiers are read-only until verified-change workflows exist. |
| Security & Sessions | `/app/security/sessions` | `platform` | Session management workspace. |
| Activities / History | `/app/activities`, `/app/history` | `platform` | Shared platform history/activity views, not separate domain modules. |

## Canonical Registry and Admin lifecycle scope
The current canonical `MODULE_DEFINITIONS` contains eight top-level lifecycle-controlled modules: Platform, Farms, Livestock, Marketplace, Inventory, Finance, Notifications, and Reports & Analytics. The registered domain resources currently map to these owners. The route inventory has additional child workspaces, but those are not all independent lifecycle modules. Keep this distinction explicit: child workspaces inherit the owning module's lifecycle; do not invent duplicate modules for embedded pages or duplicate resources.

The Admin Modules page exposes lifecycle governance for the registered module definitions. The current frontend route/navigation list is authored separately from the module registry. The review has not yet proven that persisted module lifecycle changes consistently update all user menus and direct-route handling, or that every relevant API fails closed when its owning module is disabled. This is a required Gate 1 / availability acceptance item, not assumed complete.

## Planned workspaces not yet available as complete user-facing modules
| Module/capability | Current position | Availability gate |
|---|---|---|
| Shared Search / Discovery | Store-local search exists; no shared cross-domain workspace | Indexed search across listings, services, providers and knowledge; role filters and relevance tests. |
| Documents / Photos / Video / Media | Listing media/link support only | Durable safe upload, ownership, previews, signed access, scanning and retention. |
| Messaging / Collaboration | Marketplace messaging slice exists | Shared conversations, delivery/read states, abuse controls, safe attachments and consented provider integrations. |
| External Integrations / Events | Selective connectors only | Versioned contracts, idempotency, retries, observability and per-user authorization/consent. |
| Context / Eligibility | First increment exists in Marketplace | Policies for every offering type and typed handoff to booking, quote, order, service and other workflows. |
| AI Platform / Agent Runtime | Provider/context/voice foundations exist | Local-first runtime, safe tools, cancel/timeout, multilingual auto-detection, confidence/review and complete farmer journeys. |
| Additional Agri Domains | Planned | Land/soil, water/irrigation, weather, operations, subsidies, community and logistics after core contracts stabilize. |
| Knowledge / Education | Deferred | Curated lessons/courses, provider permissions and learner progress after core modules. |
| Production / Operations | Partial operational baseline | Monitored deployment, restore drills, security/dependency closure, release/rollback and runbooks. |

## Required availability work (tracked, not falsely marked complete)
1. Define one canonical route-to-owning-module mapping in frontend route metadata. Every authenticated route must have an owner or be explicitly platform-root.
2. Drive menu visibility and disabled/deprecated route states from the canonical module lifecycle status; preserve safe access to existing records/history and user data-control actions.
3. Enforce module lifecycle server-side at the owning service/API boundary. A hidden menu is not authorization. Module disable must block new writes and preserve authorized reads, history, consent withdrawal, provider disconnect and dispute/audit duties.
4. Test Admin/Super Admin/God control parity, dependency conflicts, disabled/deprecated behavior, direct URL navigation, and API denial for each owning module.
5. Do not add a user-facing menu entry until the module has a real page and usable workflows. Planned modules remain in the roadmap until implemented.
6. Add each new workspace through Registry contracts, owning domain service, permissions, audit/history, route metadata, navigation, tests and documentation as one vertical slice.

## Current execution boundary
Gate 2 Identity / Authentication / Users remains the active package. Finish verified contact changes, platform privacy/consent, authenticated profile acceptance, full regression and CBA first. The availability audit becomes a mandatory acceptance cross-check for every subsequent domain package; do not divert into empty placeholder pages.


## Route ownership and lifecycle visibility increment — 2026-11-15 22:35 IST
- Frontend `APP_ROUTES` now declares the canonical Registry owner for every authenticated workspace route. Crops maps to Farms; Shop maps to Marketplace; profile, organization, sessions, activities/history and admin workspace routes map to Platform. Added `routesWithoutModuleOwner()` and `routesForModule()` helpers for future contract checks.
- Portal navigation now fetches module lifecycle status and labels disabled/deprecated owning modules. A disabled workspace remains reachable for existing record/history review and displays a clear banner; server authorization remains authoritative for blocking new mutations.
- The status endpoint was previously Super Admin-only, which prevented standard users from receiving safe lifecycle metadata. It is now authenticated-user-readable (class-level JWT guard remains); Registry definitions and governance endpoints remain Super Admin-only. Added a controller test for Farmer access to status and retained Super Admin restriction on resource lookup.
- Focused backend tests and frontend build are running/checking; do not mark this increment accepted until results are captured. Dynamic lifecycle status is a UI aid, not a substitute for server authorization (already checked in AuthorizationService).


## Route-to-Registry lifecycle visibility — 2026-11-15 22:40 IST
- Added `moduleId` ownership to every authenticated `APP_ROUTES` entry, including System Control and Validation Policy. Child workspaces resolve to canonical owners; added `routesWithoutModuleOwner()` and `routesForModule()` helpers.
- PortalLayout fetches the safe module status list and labels disabled/deprecated workspaces. A disabled module remains readable through its existing page and displays a warning that new changes are blocked; this respects the platform's preserve-read/history policy.
- `GET /registry/modules/status` is now available to authenticated users under the controller-level JwtAuthGuard because the lifecycle state is non-sensitive navigation metadata. Full Registry definitions, fields and governance operations remain Super Admin-only.
- Backend focused regression: 5 suites / 96 tests passed, including authenticated Farmer lifecycle-status access, Super Admin-only resource lookup, user profile owner-scoping, AuthorizationService and lifecycle dependencies. Backend Nest build exit 0. Frontend TypeScript project check exit 0; Vite production build remains in progress at this checkpoint.
- Backend AuthorizationService already enforces disabled-module mutation denial while preserving READ, READ_ACTIVITY and READ_HISTORY. This was verified in the current source; keep the server policy authoritative.
- No commit/push or main promotion. Await final Vite build, browser acceptance and full regressions before any CBA release.


## Module availability + profile acceptance — 2026-11-15 22:50 IST
- Frontend TypeScript project check: exit 0; Vite production build: exit 0 (final bundle 493.41 kB minified / 156.51 kB gzip; existing non-fatal chunk-size advisory remains).
- Backend focused regression: 5 suites / 96 tests passed; backend Nest production build: exit 0.
- New serial Playwright acceptance: 2/2 passed. `module-availability.spec.ts` proves an authenticated Farmer sees the disabled module indicator/banner and can still read an existing farm. `profile-lifecycle.spec.ts` proves the user can save/reload only display name/language/input-method and that email/role are not sent in the self-service payload.
- `git diff --check`: passed. No commit/push or CBA promotion; Gate 2 remains open.
- Next Gate 2 increments: explicit platform-wide user privacy consent (purpose-scoped append-only grant/revoke/history) and verified email/mobile change challenges. Keep Marketplace buyer consent and messaging-recipient consent separate. External SMTP/SMS provider configuration remains required for delivery acceptance.
