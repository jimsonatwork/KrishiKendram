# KrishiKendram write-route inventory — 31 October 2026

## Scope and method

A TypeScript compiler-API scan enumerated controller methods decorated with POST, PATCH, PUT or DELETE under backend/src. This is a structural inventory, not by itself proof that every service method is correctly authorized. Controller guards and service-level policy still require code review and real-role acceptance.

## Inventory summary

- 139 POST/PATCH/PUT/DELETE handlers across 19 controllers after the 2026-11-01 approval workflow endpoints were added.
- 132 handlers have JwtAuthGuard at class or method level.
- 3 intentionally public authentication handlers are rate-limited with ThrottlerGuard: AuthController.register, AuthController.login and AuthController.refresh.
- 4 intentionally public Marketplace handlers are separately constrained: one session-keyed visitor event and three HMAC-signed sandbox webhooks.
- AuthController.logout is JWT-protected.

| Controller | Handlers | JWT | Throttled public | Other public |
|---|---:|---:|---:|---:|
| AI Conversation | 7 | 7 | 0 | 0 |
| AI Model Link | 4 | 4 | 0 | 0 |
| Authentication | 4 | 1 | 3 | 0 |
| Crops | 4 | 4 | 0 | 0 |
| Farms | 17 | 17 | 0 | 0 |
| Finance | 3 | 3 | 0 | 0 |
| Intake | 2 | 2 | 0 | 0 |
| Inventory | 4 | 4 | 0 | 0 |
| Livestock Records | 1 | 1 | 0 | 0 |
| Livestock | 4 | 4 | 0 | 0 |
| Marketplace | 52 | 48 | 0 | 4 |
| Messaging Integrations | 7 | 7 | 0 | 0 |
| Notifications | 2 | 2 | 0 | 0 |
| Permission Admin | 2 | 2 | 0 | 0 |
| God Mode | 11 | 11 | 0 | 0 |
| Registry | 1 | 1 | 0 | 0 |
| Resource Transfer Requests | 5 | 5 | 0 | 0 |
| Super Admin Controls | 4 | 4 | 0 | 0 |
| Users | 5 | 5 | 0 | 0 |
| **Total** | **139** | **132** | **3** | **4** |

## Public exception controls

1. Authentication registration/login/refresh: explicit ThrottlerGuard limits; logout requires JwtAuthGuard.
2. Marketplace listing-view event: accepts a bounded session key rather than trusting a user ID; visitor analytics can be disabled by central Marketplace feature policy.
3. Sandbox payment/refund/chargeback webhooks: validate raw-body HMAC-SHA256 signatures using timingSafeEqual, validate immutable amount/currency, and enforce external-event idempotency. These are sandbox-only and do not move real money.

## Service-level policy map (reviewed areas)

- Users, Farms, Crops, Livestock, Finance, Inventory and Intake writes use AuthorizationService and resource ownership/scope policy.
- Marketplace writes use AuthorizationService plus seller/buyer ownership, participant checks, restrictions, feature flags, and sandbox webhook signature validation.
- AI conversation routes require JWT and conversation ownership; fact-draft confirmation/application is delegated to governed fact-draft authorization.
- Messaging integrations are user-scoped. When Notifications is disabled, new provider connections, sends and new consent records are blocked; consent revocation and the user's own provider disconnect remain available.
- Notifications read-state updates are scoped to the authenticated user.
- Resource transfer requests enforce requester, recipient, ownership/relationship and privileged approval boundaries.
- Permission Admin, Super Admin, Registry and God Mode routes apply role/authority checks; God Mode controls require the canonical system-God identity.

## Remaining acceptance gates

- Complete method-by-method service review and negative tests for all 139 handlers; this report does not claim that the structural inventory alone closes that gate.
- Authenticated real-role acceptance for Admin, Super Admin and God Mode, including Registry reconciliation via the Admin UI.
- Verify the two missing Reports EXPORT declarations are added, permission coverage reaches 171/171, no role grants change, and all six stale legacy entries remain preserved.
- Complete delegated-setting parity and authenticated real-role acceptance of the independent high-risk approval workflow.
- Run final full regression/builds/browser acceptance and CBA C → B → A promotion only after all gates pass.

## Final verification checkpoint — 31 October 2026

- Full backend regression after approvalRequired fail-closed checks: 77 suites / 755 tests passed.
- Backend Nest production build: exit 0.
- Frontend TypeScript/Vite production build: exit 0; main bundle 524.02 kB (162.23 kB gzip), existing non-fatal chunk-size advisory.
- Full Playwright browser regression after God Mode reason UI change: 28/28 passed in 4.5 minutes with one worker. Two earlier failures under parallel test/build load were rerun serially and passed; the serial full run is the accepted result.
- Prisma migrate status: 59 migrations found; database schema up to date. No migration was applied.
- git diff --check: passed.
- Worktree remains intentionally uncommitted and unstaged. CBA C → B → A has not been run because Gate 1 acceptance remains open.
- Strict module completion remains 0/29 until each module satisfies its full Definition of Done; engineering estimates remain 45% portfolio / 56% for the first 17 core entries.
- Remaining Gate 1 blockers: complete service-level review/negative tests for the 139 route handlers; Admin UI Registry reconciliation with an authorized actor; authenticated real-role acceptance of the implemented schema-backed independent approval workflow; Admin/Super Admin/God setting parity and real-role acceptance.


## Approval workflow route delta - 2026-11-01

- Added POST /admin/god-mode/configuration/:stableId/approval-requests. It is under the class-level JwtAuthGuard and calls assertGod, which verifies the canonical SYSTEM_GOD identity is ACTIVE.
- Added POST /admin/super-control/governance-approvals/:approvalId/decision. It is under the class-level JwtAuthGuard and Super Admin role boundary; the service independently verifies that the approver is a different active SUPER_ADMIN with ADMINISTRATIVE authority.
- Added GET /admin/super-control/governance-approvals for the Super Admin review queue.
- Updated write-handler inventory: 139 POST/PATCH/PUT/DELETE handlers across 19 controllers; 132 JWT-protected; 3 throttled public authentication handlers; 4 constrained public Marketplace handlers.
- These two new write routes are included in the remaining method-by-method semantic review and negative-test gate. The structural guard classification is not a substitute for service-policy review.


## Public exception closure - 2026-11-01

The seven public write handlers have been individually reviewed and hardened:
- Three authentication routes use explicit named throttles (register 5/minute, login 10/minute, refresh 20/minute).
- Marketplace listing-view event uses a named marketplace throttle (60/minute), bounded anonymous session key, SHA-256 session hash, published-listing check, hourly deduplication and feature-flag control.
- Three sandbox payment/refund/chargeback webhook routes use a named marketplace throttle (300/minute) and HMAC-SHA256 signature verification over raw body with timing-safe comparison. All remain simulation-only.
- MarketplaceModule imports its dedicated named throttler. A development smoke burst observed 429 responses after repeated anonymous requests, confirming the throttle is active.
- Current write-route total remains 139 across 19 controllers: 132 JWT-protected handlers and seven public exceptions. The remaining method-by-method semantic review/negative-test work is focused on the 132 authenticated handlers; the seven public exceptions are accounted for above.
- A generated per-method structural checklist is available at docs/AUTHORIZATION-WRITE-HANDLER-CHECKLIST-2026-11-01.md. Structural markers are triage only and do not replace service-policy review.

## Users lifecycle semantic review — 2026-11-01

All five Users write handlers have now been manually reviewed and service-level negative tests added. Generic user UPDATE is not a role-assignment capability: only an active Super Admin can change roles or modify a Super Admin account's status. Historical restore cannot reinstate privileged roles without an active Super Admin. Canonical God account changes/restores/deletion require the exact active canonical God identity. PENDING_DELETE/DELETED are reserved for the dedicated reversible soft-delete workflow; refresh tokens are invalidated. Focused Users regression: 37/37 tests passed.
