# KrishiKendram — CTO Master Blueprint

> **Living source of truth for product vision, architecture, scope, roadmap,
> implementation status, development guardrails, and architectural decisions.**
>
> This document must be updated at meaningful Git/versioning milestones and
> immediately when a major architectural decision changes.

---

# 0. Current CTO State

| Item | Current State |
|---|---|
| Repository | `/home/jj/Dev/KrishiKendram` (active WSL repo) |
| Branch | Canonical main at `fb252d5`; active C development branch `cto/identity-session-management-20261115` |
| Current checkpoint | Gate 1 governance and module controls promoted through Integration — 15 Nov 2026 |
| Current checkpoint message | merge: promote verified Gate 1 through Integration |
| Current primary phase | Gate 2 Identity / Authentication / Users |
| Current platform priority | Complete identity/session, recovery, organization and profile workflows; then resume domain-module closure |
| Working-tree state | Gate 2 session-management increment in progress; verify git status at each checkpoint |
| Development mode | Incremental, reversible, test-driven; preserve CBA C→B→A promotion boundaries |
| Next major target | Close Gate 2 authenticated real-role acceptance, then continue Farm Assets → Farm Records → Livestock → Crops |

## Current Status

### Complete / Established

- Phase 0 baseline/checkpoint process.
- NestJS + Prisma + PostgreSQL backend foundation.
- React/Vite frontend foundation.
- Authentication baseline.
- RBAC baseline.
- Registry resource definitions.
- Registry field definitions and validation foundation.
- Central Field Policy validation/normalization foundation.
- Authorization persistence foundation.
- Resource authorization foundation.
- Field-level authorization foundation.
- Farms authorization/validation migration.
- Farm Asset authorization/validation migration.
- Farm Record authorization foundation.
- Crop authorization/validation migration.
- Intake authorization-before-extraction flow.
- Canonical crop persistence through `CropsService.createFromIntake`.
- Users validation through shared Field Policy helper.
- Auth registration validation through shared Field Policy helper.
- Super Admin administrative protections currently implemented.
- Transfer lifecycle workflow now exposes pending administrative approvals through an authorization-checked API and History workspace UI.
- Existing authorization tests currently passing: 56/56.
- Backend full test suite currently passing: 330/330.
- Frontend production TypeScript/Vite build currently passing.

### Current Architectural Position

Authorization core is considered an **established foundation**, not an area
for unnecessary rewrite.

### 2026-09-29 Core Completion Direction

The current repository contains substantial lifecycle foundations and two newer
vertical slices (Livestock and Marketplace). Those slices remain, but further
breadth expansion is parked. Core completion is now measured against the
Execution Bible 12-point gate across Auth, Users/Admin, Farms, FarmAsset,
FarmRecord, Crop, Intake, lifecycle/history, frontend UX/compatibility, and
production readiness. Current module status is PARTIAL until the complete
acceptance evidence is closed; passing builds/tests alone do not upgrade a
module to COMPLETE.

### 2026-09-26 Major Lifecycle Checkpoint

The platform now explicitly treats **member identity, resource identity,
ownership, farm association, and movement as separate concerns**. A person may
exist without a farm and a resource may be owned by a member without requiring
a farm as the ownership container.

Implemented foundation:

- Permanent `User.memberId` identity anchor using `IN-` + 10 digits.
- Existing users backfilled with stable member IDs.
- `ResourceTransferRequest` persisted as a governed workflow object.
- Source owner initiates a transfer request; destination member can accept or
  reject it.
- Source member can cancel a pending request.
- Authorized administrators can approve a pending request.
- Accepted/approved requests execute the existing temporal ownership,
  movement, and evidence lifecycle rather than directly rewriting ownership.
- Farm ownership transfer also updates the canonical `Farm.ownerId` field.
- Quantified partial FarmAsset transfer is implemented atomically through split + transfer lifecycle semantics.

Architectural rule:

> A transfer request is a workflow; the transfer itself is a governed change to
> resource relationships. Ownership is not represented by editing a farm or
> member profile.

### 2026-09-28 V0.5.24 A/B/C Promotion Recovery Checkpoint

The documented A/B/C repository posture has been restored from the canonical checkpoint. Integration and Development remotes were promoted to the exact canonical commit, while their previous states were preserved as recovery tags; Development uncommitted work was preserved in a local stash before promotion.

Validation:
- Canonical, Integration, and Development were verified at the same promoted checkpoint before this documentation checkpoint.
- Integration recovery tag: `pre-v0.5.23-integration-promotion` → `6c6c626`.
- Development recovery tag: `pre-v0.5.23-development-promotion` → `dc7c6fc`.
- Development pre-promotion working tree is preserved in the local promotion-recovery stash.
- No destructive history loss was introduced; promotion used force-with-lease after explicit preservation.

### 2026-09-28 V0.5.23 Relationship Child Access Verification Checkpoint

Relationship-aware Farm access and FarmAsset/Crop child authorization/history surfaces were re-audited against the canonical services, controllers, and access policy. The established FarmAccessService resolves active relationship-backed access before the owner fallback, and FarmAsset/Crop history endpoints remain authorization-protected. No additional authorization abstraction is required.

Validation:
- Focused backend regression: 5 suites / 100 tests passed.
- Canonical Git worktree is clean and synchronized with origin/main before this checkpoint.
- A/B/C promotion was not falsely marked complete: the current Git worktree list exposes only the canonical main worktree, so Integration/Development promotion infrastructure remains a separate process prerequisite.

### 2026-09-28 V0.5.22 Contextual History Navigation Checkpoint

Farm and Crop workspaces now provide direct navigation into the shared History workspace with the selected farm/crop name prefilled as the timeline search query. This keeps lifecycle history centralized while removing a navigation gap between operational detail and the unified audit/history view.

Validation:
- Frontend TypeScript/Vite production build passed.
- git diff --check passed.
- Existing bundle warning remains isolated as a separate performance/code-splitting task; no risky global bundling change was introduced.

### 2026-09-28 Unified Timeline Discovery Checkpoint

The History workspace now provides a single searchable and filterable view across farm, crop, record, and lifecycle events. This is a presentation-layer completion step over the already established movement, lineage, relationship, evidence, and history APIs; no new domain abstraction was introduced.

Validation:

- Frontend TypeScript build passed.
- Frontend production Vite build passed.
- Relationship/lifecycle regression: 13 suites / 52 tests passed.
- `git diff --check` passed.

### 2026-09-28 Transfer Administration Checkpoint

The existing transfer workflow already supported administrator approval in the service layer, but the platform did not expose a safe administrative pending queue to the frontend. This checkpoint closes that integration gap without changing the established ownership/movement/evidence model.

Implemented:

- Authorization-checked administrative pending transfer query.
- Frontend API contract for pending administrative transfers.
- History workspace approval queue for privileged roles.
- Approval action wired to the existing atomic transfer completion lifecycle.
- Focused transfer tests expanded to cover privileged listing and regular-member denial.
- Full backend validation: 36 suites / 330 tests passed.
- Frontend production build passed.

Architectural guardrail: administrative approval remains a workflow action; it does not bypass the canonical relationship, movement, lineage, evidence, audit, or authorization services.

The current execution frontier is V0.4 concrete lifecycle adoption:

```text
Existing platform primitives
        ↓
Concrete business lifecycle
        ↓
Authorization + relationship + movement/evidence/lineage
        ↓
Focused tests + frontend exposure
        ↓
Git checkpoint + execution-record synchronization
        ↓
Next concrete lifecycle
```

The Registry → Capability → Permission → Authorization foundation is established and should not be reopened without evidence of a real gap.

---

# 1. Product Vision

KrishiKendram is intended to become a:

**production-grade, open-source, modular agricultural platform**

It is not intended to remain a simple CRUD application.

The platform should support an expanding agricultural ecosystem including:

- Farmers
- Agricultural experts
- Service agents
- Spare-parts/service providers
- Pesticide/pharma-related participants
- Future agriculture ecosystem roles

The platform must be:

- Secure
- Scalable
- Modular
- Cross-device
- PWA-oriented
- AI-ready
- History-aware
- Transaction-aware
- Authorization-aware
- Extensible without repeated architectural rewrites

---

# 2. AI Direction

The platform should eventually support AI interactions through:

- Text
- Voice
- Photo/image
- Document scanning
- Mixed inputs
- Later video

AI must operate through the same security and authorization boundaries as
normal application functionality.

Target flow:

```text
User
 ↓
Authentication
 ↓
Authorization
 ↓
Permitted Data / Context
 ↓
AI Abstraction Layer
 ↓
AI Provider
 ↓
Audited Result
```

AI must never receive unrestricted historical, farm, personal, business, or
other protected data merely because an internal service can access it.

---

# 3. Product UX Direction

Target experience:

- Compact
- Secure
- Futuristic
- Fast
- Low-friction
- Responsive
- Cross-device
- PWA-like
- Capability-aware

Themes currently envisioned:

- `krishi`
- `ocean`
- `harvest`
- `midnight`

The application should feel like an actual product rather than an exposed
backend CRUD interface.

---

## V0.5 Frontend Policy — Platform-Controlled UI Foundation

The frontend is governed by a central platform policy so backend evolution and
frontend evolution remain contract-driven rather than requiring screens to be
dismantled and refitted.

### Policy Ownership
The platform control plane is the canonical owner of Module, Resource, Field,
Validation/Normalization, Capability/Authorization, UI, Navigation,
Dependency, Segment and Lifecycle/History contracts. The frontend consumes
these contracts and must not become the hidden owner of backend business rules.

### Centralized Field Policy
Every registered field should centrally define stable identity, type,
required/optional state, nullability, limits, allowed values, defaults,
search/sort behavior, label/help text, control hints, visibility/editability,
sensitivity, normalization and dependencies. Backend validation remains the
final authority; frontend validation is an adapter over this canonical
contract, never a second business-validation system.

### Layered UI Policy
Canonical Field Policy flows through Global/Default -> Module -> Screen/
Workspace -> Segment/User-Context -> Runtime Authorization. Overrides may
control visibility, editability, required state, ordering, grouping, control
type, help and contextual restrictions, but never replace authorization.

### Inclusive Segment UI
Different roles, user categories, module audiences and operational contexts
must be supported without duplicating screens. Example: FarmAsset.quantity
can be globally numeric/minimum-zero, required on create, constrained by
available quantity on transfer, and read-only on lease screens.

### Module Attach / Detach
Modules declare identity, enabled state, dependencies, resources, capabilities,
permissions, navigation, UI policies and lifecycle/history participation.
**Detach means disable, not delete:** hide navigation/block new operations
while preserving data, relationships, movements, evidence, lineage and history.
Reactivation must remain possible.

### Super Admin Platform Control
Super Admin must have governed platform-wide inspection of every registered
resource, including parent/child records, relationships, ownership/custody/
lease, movements, evidence, lineage, history, dependencies, authorization,
field policy and module membership. Capability-driven actions may include
View/Create/Edit/Delete/Archive/Restore/History/Dependencies/Relationships/
Transfer/Assign/Lease-Return and controlled temporary restrictions.
AuthorizationService remains the final enforcement point.

### Dependency-Aware Administration
Before change/delete, expose registered parents, children, active/historical
relationships, movements, evidence, lineage and cross-resource references.
Distinguish permitted, permitted-with-warning, lifecycle-first and invariant-
blocked operations. This must be server-enforced, not just a UI dialog.

### Contract-Driven Navigation and Actions
Avoid scattered hardcoded role checks. Navigation, buttons, actions and field
editability consume centralized capability/policy results. Frontend checks
improve UX only; backend authorization remains authoritative.

### Stable Frontend Contract Boundary
Before UI work: inspect domain behavior; confirm Registry resources/fields;
confirm authorization; confirm lifecycle/history; confirm DTO/API contract;
define frontend TypeScript contract; connect centralized field-policy
adapters; reuse generic controls; add specialized UI only for genuine domain
behavior; run focused tests/build/runtime verification; checkpoint and sync
Blueprint/Bible/Changelog. The UI is the final consumer, not the contract owner.

### Generic vs Specialized UI
Shared controls cover common field rendering, validation, capabilities,
history, relationships, dependencies, evidence, movements and standard
states. Specialized controls remain for genuine workflows such as FarmAsset
split, transfer, lease and crop-specific operations.

### V0.5 Guardrails
Extend existing Registry, Authorization, Relationship, Movement, Lineage and
History foundations. Do not add a second authorization/validation engine,
speculative rules engine, duplicate lifecycle model, frontend-only security,
or module deletion-as-disablement. Prefer lightweight contract adapters and
reusable metadata over heavy code generation/configuration.

# 4. Core Architecture Principle

## Centralize ownership, modularize implementation.

Every important platform rule should have one canonical owner.

Examples:

### Validation

```text
Field Policy
    ↓
Canonical validation + normalization
    ↓
Frontend / API / Service / Future Modules
```

Do not create competing validation definitions with subtly different rules.

### Authorization

```text
Authorization
    ↓
Registry / Field Policy validation
    ↓
Normalization
    ↓
Mutation
```

Protected data must not be extracted or mutated before authorization.

---

# 5. Platform Layers

## Layer 1 — Application

Frontend experience:

- React
- Vite
- Tailwind
- shadcn
- Zustand
- React Hook Form
- Responsive/PWA architecture

## Layer 2 — Module

Business modules:

- Users
- Farms
- Crops
- Intake
- Assets
- Farm Records
- Future agricultural modules

## Layer 3 — Platform

Cross-cutting capabilities:

- Authentication
- Authorization
- Registry
- Field Policy
- Metadata
- Provenance
- Audit
- History
- Capability system
- API architecture
- Route architecture

## Layer 4 — Domain

Agriculture/business behavior.

## Layer 5 — Data

- PostgreSQL
- Prisma
- History/version records
- Audit records
- Provenance
- Relationships

## Layer 6 — Infrastructure

- Docker
- Development tooling
- Deployment
- Backups
- Logging
- Integrations

---

# 6. Security Foundation

Security is a permanent architectural requirement.

Protect:

- Passwords
- Access tokens
- Refresh tokens
- Personal data
- Business data
- Farm data
- Files
- Browser storage
- API traffic
- Logs
- Backups
- Third-party integrations

Security must be considered across:

```text
Web
Mobile
Desktop
API
Browser
Network
Logs
Backups
Integrations
```

Security must be designed into the platform rather than retrofitted after
feature development.

---

# 7. Data and History Foundation

The platform must eventually support:

- Immutable audit
- Provenance
- Original input preservation
- Correction
- Reversal
- Versioning
- Soft deletion
- Permanent deletion
- Retention
- Recovery
- Authorization-aware recall
- Temporal reconstruction
- Farm Timeline
- Creator attribution
- Updater attribution
- Deleter attribution
- Source attribution

Sources should distinguish:

- HUMAN
- SYSTEM
- AI
- IMPORT
- API

AI context must pass through authorization.

---

# 8. Field Platform

The Field Platform is the canonical owner of field-level behavior.

## Field Policy

Should support:

- Type
- Required/optional
- Length
- Format
- Enum
- Normalization
- Sanitization
- Security rules
- Contextual restrictions

## Field Metadata

Target metadata includes:

- Display label
- Description
- Category
- UI hints
- Sensitivity
- Searchable
- Sortable
- Filterable
- AI-readable
- AI-writable

## Field Provenance

Eventually track:

- Original input
- Normalized value
- Source
- Actor
- Timestamp
- Transformation
- Correction/version history

---

# 9. Authorization Architecture

Current persisted authorization models:

- `Permission`
- `RolePermission`
- `AccessGrant`
- `FieldPermission`

Current authorization flow:

```text
AuthorizationService.authorize()
             ↓
      resource decision
             ↓
      exact permissionId
             ↓
FieldPolicyEvaluationService
             ↓
       field decision
```

## Current implemented scopes

- GLOBAL
- OWN
- FARM

## Declared but not yet implemented

- ASSIGNED
- ORGANIZATION
- SHARED
- PUBLIC

Unsupported scopes must fail closed until their actual relationship semantics
and data model exist.

## Current authorization status

The core AuthorizationService remains the established authorization decision
engine.

The current capability/persistence milestone is complete:

- Registry resource definitions declare CRUD capabilities.
- PermissionService owns Permission persistence.
- PermissionService owns RolePermission reconciliation.
- AuthorizationModule provides PermissionService.
- Seed capability persistence uses PermissionService rather than direct
  Prisma persistence.
- ADMIN and SUPER_ADMIN receive GLOBAL CRUD permissions derived from
  registered resource capabilities.
- FARMER receives the resource's declared ownership scopes.
- Existing authorization behavior remains in AuthorizationService.

Verification at checkpoint `32b502d`:

- Authorization regression suite: 56/56 tests passed.
- PermissionService focused suite: 4/4 tests passed.
- Registry/capability regression coverage passed.
- Production build passed.
- Seed verification: 44 Permission rows.
- Seed verification: 84 RolePermission rows.
- Logical permission duplicates: 0.

The next integration step is connecting persisted capabilities more directly
to authorization behavior without rewriting the established
AuthorizationService core.

## Current authorization gaps

### 1. Unsupported scopes

The four scopes above are declared but intentionally fail closed.

Do not implement them without defining their real relationship semantics.

### 2. Capability architecture

Registry resource definitions now declare supported capabilities.

The platform capability flow is:

Registry resource definition
→ declared capability
→ PermissionService persistence
→ Permission
→ RolePermission / AccessGrant
→ AuthorizationService

Permission persistence is owned by PermissionService rather than duplicated
in seed/application code.

Registered resources declaring CRUD capabilities automatically participate in
the administrative capability model. ADMIN and SUPER_ADMIN receive GLOBAL
CRUD permissions for those declared capabilities, while FARMER receives the
resource's declared ownership scopes.

This is the foundation for platform-driven administrative capability. The
remaining work is stronger runtime integration between persisted capabilities
and authorization behavior.

### 3. Permission → Authorization integration

Persisted Registry capabilities now have a platform owner through
PermissionService. The remaining work is to integrate those persisted
capabilities more directly with AuthorizationService while preserving
the existing authorization engine, scope semantics, and fail-closed
behavior.

### 4. Domain-specific scope resolution

`AuthorizationService` currently resolves FARM scope through a Farm query.

This is acceptable for current behavior.

Long-term, scope/resource resolution should be generalized so that the
authorization engine does not accumulate domain-specific queries.

### 5. Field transformations

MASK / REDACT / AGGREGATE / TRANSFORM are represented and evaluated.

Actual response transformation belongs to a later data/response security layer.

---

# 10. Registry Architecture

Registry is intended to become the platform source of truth for modules,
resources, fields, and capabilities.

Target responsibilities:

- Module definition
- Module lifecycle
- Resource definition
- Resource registration
- Field definition
- Field policy
- Capability definition
- Permission/capability integration
- Dependency registration
- Versioning
- Lifecycle state
- Administrative capability generation

Target conceptual structure:

```text
Module
 ├── Resources
 │    ├── Fields
 │    └── Capabilities
 │
 ├── Dependencies
 └── Lifecycle
```

New modules should not require repeated manual implementation of every
cross-cutting platform capability.

---

# 11. Super Admin Architecture

Super Admin must have complete administrative capability over the platform,
subject to explicit security safeguards.

Current behavior:

- ADMIN and SUPER_ADMIN receive GLOBAL CRUD for registered resources whose
  Registry definition declares the corresponding CRUD capability.
- User administration has additional explicit platform permissions.
- Super Admin safety protections remain in UsersService.

Target:

**New registered resources automatically participate in the administrative
capability model.**

This should be implemented through Registry/Capability architecture rather
than an ever-growing manually maintained list.

---

# 12. Audit Architecture

Target: one unified platform audit system.

Audit should capture, where applicable:

- Actor
- Action
- Resource
- Resource ID
- Source
- Request context
- Before state
- After state
- Provenance
- Security-sensitive redaction

Potential sources:

- HUMAN
- SYSTEM
- AI
- IMPORT
- API

Legacy/duplicate audit implementations should be retired only after safe
migration.

---

# 13. Authentication Architecture

Current authentication is functional.

Target:

- Secure API client
- Session manager
- Refresh-token flow
- Credential protection
- Logout/revocation
- Frontend session restoration
- Cross-device support
- Elimination of unsafe credential-storage patterns

Password policy remains centrally defined.

---

# 14. Domain Migration

The migration must preserve:

```text
Authorization
     ↓
Validation
     ↓
Normalization
     ↓
Mutation
```

## Farms

Largely migrated.

## Farm Assets

Ownership/CRUD foundation migrated.

## Farm Records

Authorization/field-policy foundation established; migration continues.

## Crops

Largely migrated.

Canonical intake persistence:

```text
IntakeService
     ↓
CropsService.createFromIntake()
     ↓
Crop persistence
```

## Intake

Partial migration.

Authorization happens before:

- extraction
- sensitive payload processing
- persistence delegation

---

# 15. Frontend Architecture

Target:

```text
App
 ├── Route Registry
 ├── Capability-driven Navigation
 ├── Module APIs
 ├── Shared Forms
 ├── Shared Field Policy
 ├── Zustand Stores
 └── Domain Pages
```

Eventually eliminate:

- Duplicated validation
- Scattered role checks
- Manual pathname routing
- Giant page components
- Monolithic API layers

Frontend restructuring must be incremental and driven by actual platform
requirements.

---

# 16. Phase Roadmap

## PHASE 0 — BASELINE

- Git checkpoint
- Build
- Tests
- Environment verification

**Status: COMPLETE**

---

## PHASE 1 — FIELD PLATFORM

- Field Policy
- Validation engine
- Normalization
- Field Metadata
- Field Provenance

**Status: Substantially established**

Remaining:

- Broader Field Metadata
- Full Field Provenance foundation

---

## PHASE 2 — AUTHORIZATION

- Complete scopes
- Resource authorization
- Field authorization
- Super Admin global capability
- Permission uniqueness
- Access grants

**Status: Core foundation established**

Remaining:

- Registry/Capability integration
- Generic scope resolution
- Future scope implementations when domain semantics exist

---

## PHASE 3 — REGISTRY / CAPABILITY

- Module definition
- Resource registration
- Module lifecycle
- Dependencies
- Capability registration
- Permission integration
- Automatic Super Admin capability

**Status: ACTIVE — INTEGRATION UNDERWAY**

### Immediate objective

Connect persisted Registry capabilities to the established AuthorizationService
so authorization can consume the platform capability model without rewriting
the existing authorization engine.

Completed foundation:

- Registry declares resource capabilities.
- PermissionService owns Permission persistence.
- PermissionService owns RolePermission reconciliation.
- Seed derives administrative CRUD permissions from registered capabilities.
- Existing authorization tests and build remain green.

Next block:

- strengthen Permission → Authorization integration,
- verify capability persistence and authorization behavior together,
- preserve GLOBAL / OWN / FARM semantics,
- keep unsupported scopes fail-closed,
- avoid duplicate authorization logic.

---

## PHASE 4 — AUDIT

- Unified platform audit
- Redaction
- Mutation integration
- Request/source context
- Legacy audit retirement

**Status: PARTIAL**

---

## PHASE 5 — USERS

- Users → Field Policy
- Users → Authorization
- Users → Audit
- Users → History
- Users → Registry
- Super Admin rules

**Status: SUBSTANTIAL**

Recent completed migration:

- Users validation through shared Field Policy helper.

---

## PHASE 6 — AUTH

- API client
- Session manager
- Refresh flow
- Secure credentials

**Status: FUNCTIONAL / HARDENING REMAINS**

---

## PHASE 7 — DOMAIN

- Farms
- Crops
- Intake
- Assets
- Farm Records

**Status: ACTIVE MIGRATION**

---

## PHASE 8 — FRONTEND PLATFORM

- API architecture
- Module APIs
- Capability-driven navigation
- Route Registry
- Shared forms
- Validation consolidation

**Status: LATER PLATFORM PHASE**

---

## PHASE 9 — FINAL HARDENING

- Security audit
- Field-policy tests
- Authorization matrix
- Module lifecycle tests
- API integration tests
- Critical UI workflows

**Status: LATER**

---

# 17. Development Guardrails

## Rule 1 — Do not gold-plate

If an implementation is correct for the current architectural stage:

**KEEP IT.**

Do not refactor merely because it could theoretically be cleaner.

## Rule 2 — Fix forward

Prefer:

```text
Small architectural correction
        ↓
Focused tests
        ↓
Build
        ↓
Git checkpoint
        ↓
Next layer
```

over large rewrites.

## Rule 3 — Evidence before change

For an unfamiliar subsystem:

```text
Inspect enough
    ↓
Decide
    ↓
Implement
```

Do not investigate every possible edge case before making a safe,
well-supported implementation.

## Rule 4 — No behavior regression

Unless behavior is intentionally changing:

- Preserve authorization
- Preserve validation
- Preserve normalization
- Preserve ownership
- Preserve API contracts
- Preserve meaningful existing tests

## Rule 5 — Test with the change

Related implementation and tests should move together.

Prefer focused batches of up to approximately five related files/suites.

## Rule 6 — Checkpoint coherent versions

At meaningful milestones:

```text
Implement
 → Test
 → Build
 → Verify
 → Git checkpoint
 → Update Blueprint
 → Update Changelog
 → Reassess
```

## Rule 7 — Stop unnecessary deep investigation

Ask:

> Do we have enough evidence to safely implement the next required
> architectural step?

If yes:

**STOP INVESTIGATING → IMPLEMENT.**

If no:

Investigate only the missing decision.

---

# 18. Change Classification

Every significant architectural finding should be classified as one of:

### KEEP

Already correct.

### MODIFY

Correct architecture but implementation is incomplete or incorrect.

### ADD

Missing capability required by the blueprint.

### MERGE

Duplicate implementations should have one canonical owner.

### MOVE

Implementation belongs in another architectural layer.

### RETIRE

Legacy implementation no longer belongs after migration.

---

# 19. Current Git Baseline

Current verified checkpoint:

```text
e83bff5  Integrate temporal relationships with Farm lifecycle
7d6904b  Add RelationshipEvidence foundation
9b14cd3  Add ResourceLineage foundation
7750fc6  Add ResourceMovement foundation
7dfe070  Complete UsersService field policy migration
5a7921c  Add first-class registry capability contracts
c019c1b  Add CTO master blueprint and architecture control docs
a061cc3  Refactor Auth validation through shared helper
```

This blueprint is currently aligned with checkpoint:

```text
e83bff5
```

The current engineering frontier is:

**Farm integration → relationship-aware lifecycle semantics → authorized history UI**

The product-direction baseline remains PMD v0.2 — 23 Sep 2026.
# 20. Versioning Protocol

The blueprint is a living document.

It should be refreshed:

### Mandatory

- At each coherent architectural Git checkpoint
- After a phase milestone
- After a major architecture correction
- After a significant scope change
- After retiring/replacing a platform component

### Not mandatory

- Every tiny bug fix
- Every individual file edit
- Every test-only correction
- Every temporary development state

The goal is to represent **stable project reality**, not every intermediate
state.

---

# 21. CTO Status Template

Use this format when resuming major work:

```text
KK CTO STATUS
────────────────────────────
Version:
Git checkpoint:

Current Phase:
Current Layer:
Current Objective:

Done:
- ...

In Progress:
- ...

Remaining:
- ...

Next:
- ...

Git:
- clean / modified
- checkpoint: ...

Guardrails:
- authorization first
- canonical validation
- no behavior regression
- no unnecessary deep audit
```

---

# 22. Do Not Do Now

Unless new evidence changes the plan:

- Do not rewrite AuthorizationService.
- Do not implement unused authorization scopes prematurely.
- Do not perform broad validation audits.
- Do not refactor working services without architectural need.
- Do not build frontend capability navigation before the platform capability
  foundation is ready.
- Do not replace working Registry/Authorization infrastructure merely for
  theoretical purity.
- Do not perform destructive database/container operations without review.
- Do not weaken tests to make a migration pass.

---

# 23. Immediate Next Objective

## Permission → Authorization Integration

The Registry → Capability → Permission persistence foundation is complete.

The next engineering block is to connect persisted capabilities more directly
to the established AuthorizationService.

Target flow:

```text
Registry Module Definition
        ↓
Registered Resource
        ↓
Declared Capability
        ↓
PermissionService
        ↓
Permission
        ↓
Role / Grant
        ↓
AuthorizationService
```

Primary requirements:

- preserve the established AuthorizationService engine;
- persisted permissions represent Registry-declared capabilities;
- administrative CRUD capability remains platform-driven;
- GLOBAL / OWN / FARM behavior remains correct;
- unsupported scopes remain fail-closed;
- capability persistence and authorization behavior receive targeted tests;
- no duplicate authorization engine is introduced.

The immediate goal is stronger platform integration, not a rewrite of
AuthorizationService.
# 24. Definition of Architectural Success

A platform layer is considered complete only when:

1. Its canonical ownership is clear.
2. Its implementation is reusable.
3. Existing behavior is preserved unless intentionally changed.
4. Authorization boundaries are enforced.
5. Validation/normalization remains centralized.
6. Tests cover the important behavior.
7. The layer integrates with Registry where appropriate.
8. Super Admin capability is handled consistently.
9. Audit/history/provenance requirements are not bypassed.
10. The implementation is represented accurately in this blueprint.

---

# 25. Golden Rule

> **Build the platform underneath the features, not a pile of features that
> later needs to become a platform.**

When the architecture is already correct:

**KEEP.**

When it is incomplete:

**MODIFY.**

When something is missing:

**ADD.**

When ownership is duplicated:

**MERGE.**

When something belongs elsewhere:

**MOVE.**

When legacy infrastructure has been safely replaced:

**RETIRE.**

Always move the project forward.

---

# CTO V0.3 ARCHITECTURE AMENDMENT

**Date:** 25 September 2026
**Status:** ACTIVE
**Architecture Version:** V0.3
**Relationship to V0.2:** Additive evolution. V0.2 remains the baseline except where this amendment explicitly extends or supersedes it.

## 1. V0.3 Purpose

KrishiKendram V0.3 is a controlled architectural evolution, not a platform rewrite.

The existing Registry, Authorization, Audit, History/Provenance, Prisma, backend services, frontend infrastructure, security model, and domain modules remain valid foundations.

The governing implementation principle is:

> **Fix while upgrading. Extend while preserving. Migrate only when the replacement is proven.**

V0.3 introduces a stronger model for real-world resource relationships, ownership changes, leases, custody, operational access, transfers, partial transfers, lineage, and evidence.

## 2. V0.3 Architectural Direction

The platform will progressively introduce four complementary capabilities:

1. **Resource Relationship**
   - Who is related to a resource?
   - What is the relationship?
   - When did it start and end?
   - What is its current status?

2. **Resource Movement**
   - What business event changed the resource relationship or location?
   - Sale, transfer, lease, inheritance, gift, partial transfer, split, merge, etc.

3. **Resource Lineage**
   - Where did this resource or resource portion come from?
   - What predecessor resources produced it?
   - What successor resources resulted from a split or transfer?

4. **Relationship Evidence**
   - What document, transaction, proof, or verification supports the relationship or movement?

These capabilities are introduced progressively, beginning with the Farm domain and then extending to FarmAsset, FarmRecord, Livestock, Crop, and other applicable resources.

## 3. Ownership Is Temporal

Ownership must be treated as a time-aware business relationship rather than merely a mutable current-state attribute.

The existing `Farm.ownerId` remains useful during migration as a compatibility/current-state field.

However:

- historical ownership must not be destroyed by updating `ownerId`;
- ownership changes must produce historical relationship records;
- effective dates must be preserved;
- previous owners must remain identifiable according to authorization;
- transfers must preserve original record provenance;
- future architecture must support ownership succession without rewriting history.

The authoritative temporal model will progressively move toward relationship history while retaining compatibility with existing fields during migration.

## 4. Ownership Is Not the Same as Use

The platform must distinguish:

- ownership;
- co-ownership;
- possession;
- lease;
- custody;
- management;
- operational control;
- service relationship;
- advisory relationship;
- authorized use;
- authorization to perform a specific action.

A user may therefore interact with a resource without owning it.

Examples include:

- a farmer leasing another farmer's land;
- a manager operating a farm;
- a worker performing assigned work;
- a veterinarian accessing livestock;
- a mechanic servicing farm equipment;
- a caretaker maintaining livestock;
- a service provider operating on behalf of an owner.

Role alone must not determine resource ownership or access.

## 5. Resource Relationship Foundation

V0.3 introduces a generic relationship concept capable of representing relationships between users and resources.

Conceptual fields include:

- `resourceType`
- `resourceId`
- `userId`
- `relationshipType`
- `status`
- `validFrom`
- `validUntil`
- `endedAt`
- `endedReason`
- `createdAt`
- `updatedAt`
- `createdBy`
- `updatedBy`
- optional predecessor/successor relationship references

Initial relationship types may include:

- `OWNER`
- `CO_OWNER`
- `LESSEE`
- `MANAGER`
- `WORKER`
- `CUSTODIAN`
- `CARETAKER`
- `SERVICE_PROVIDER`
- `ADVISOR`
- `VETERINARIAN`
- `AUTHORIZED_OPERATOR`

The exact Prisma schema must be derived from the existing data model before implementation. This list is the architectural contract, not permission to invent a disconnected parallel schema.

## 6. Relationship Status

Relationship type and relationship status are separate concepts.

Initial status vocabulary:

- `ACTIVE`
- `EXPIRED`
- `TRANSFERRED`
- `REVOKED`
- `TERMINATED`
- `SUSPENDED`

`validUntil` may use a far-future technical default where appropriate to represent "no scheduled expiry."

It must **not** be interpreted as permanent ownership.

Authoritative business state comes from the relationship status and effective dates.

Protected operations must evaluate the current effective relationship at operation time rather than relying only on information captured at login.


## 7. Resource Movement

Relationship history alone is insufficient for business reconstruction.

V0.3 therefore introduces **Resource Movement** as a first-class business-history concept.

A movement represents a meaningful business event affecting ownership, possession, custody, allocation, location, or resource lineage.

Initial movement types may include:

- `SALE`
- `PARTIAL_SALE`
- `TRANSFER`
- `PARTIAL_TRANSFER`
- `LEASE`
- `LEASE_END`
- `INHERITANCE`
- `GIFT`
- `DONATION`
- `ALLOCATION`
- `REALLOCATION`
- `RETURN`
- `MERGE`
- `SPLIT`
- `RECOVERY`
- `LOCATION_CHANGE`
- `CUSTODY_CHANGE`

A movement should conceptually preserve:

- source user/resource;
- destination user/resource;
- movement type;
- affected resource;
- affected quantity or portion where applicable;
- effective date/time;
- recorded date/time;
- reason;
- transaction reference;
- evidence reference;
- provenance;
- creator/updater attribution.

Movement history is a business record and must not be confused with ordinary technical audit entries.

## 8. Partial Sale and Partial Transfer

V0.3 must support situations where only part of a resource is transferred.

Examples include:

- part of a farm's land being sold;
- part of a land parcel being transferred;
- part of a livestock group being transferred;
- selected assets moving to another owner;
- a resource being divided between multiple parties.

A partial movement must not overwrite the original resource history.

Instead, the architecture must preserve the relationship between:

- the original resource;
- the retained portion;
- the transferred portion;
- any newly created resource representation;
- subsequent movements.

This creates a lineage branch that allows the platform to answer:

> Where did this current resource or portion come from?

and:

> What happened to the original resource after the split or partial transfer?

The implementation should avoid duplicating historical records unnecessarily.

## 9. Resource Lineage

Resource lineage records derivation between resources or resource portions.

Initial lineage relationships may include:

- `DERIVED_FROM`
- `SPLIT_FROM`
- `MERGED_FROM`
- `TRANSFERRED_FROM`

Lineage exists to preserve business continuity across:

- split;
- merge;
- partial transfer;
- partial sale;
- derived resources;
- future resource restructuring.

Lineage must preserve historical identity and must not replace audit history.

## 10. Relationship Evidence

Relationships and movements may require supporting evidence.

Conceptual evidence metadata includes:

- `documentType`
- `documentNumber`
- `documentDate`
- `issuer`
- `verificationStatus`
- `verifiedBy`
- `verifiedAt`
- `notes`
- secure document/file reference

Examples include:

- sale deed reference;
- lease agreement;
- transfer document;
- inheritance document;
- allocation order;
- service authorization;
- ownership proof;
- government or institutional reference.

Actual uploaded documents must remain within the platform's secure file/document infrastructure.

The relationship or movement record should reference the secure document rather than embedding uncontrolled file content.

Evidence verification must be authorization-aware and auditable.

## 11. Audit, History, Movement, and Lineage Are Different

V0.3 explicitly separates four related but different concepts.

### Technical Audit

Answers:

> What did a user, system, API, import, or AI process do?

Examples:

- created a record;
- changed a field;
- deleted a record;
- restored a record;
- accessed an administrative function.

### Record History / Provenance

Answers:

> How did this stored record change over time?

This includes:

- original input;
- corrections;
- revisions;
- reversals;
- versions;
- creator/updater/deleter attribution;
- source/provenance.

### Resource Relationship History

Answers:

> Who had what relationship with this resource, and when?

Examples:

- owner;
- lessee;
- manager;
- custodian;
- veterinarian;
- authorized operator.

### Resource Movement History

Answers:

> What business event caused a resource, portion, relationship, or location to change?

Examples:

- sale;
- transfer;
- lease;
- partial transfer;
- split;
- merge;
- inheritance.

These layers should be linked where appropriate, but they must not be collapsed into one ambiguous history table.

## 12. Authorization Integration

V0.3 does not replace the existing permission architecture.

The existing authorization model remains foundational:

- `GLOBAL`
- `OWN`
- `FARM`

These scopes continue to provide coarse authorization boundaries.

`FARM` means access within the relevant farm boundary. It does not inherently mean that the user owns the farm.

Resource relationships supplement authorization by providing contextual facts about the user's current and historical relationship with the resource.

Conceptually, authorization evolves toward:

> **Role + Permission + Scope + Current Resource Relationship + Field Policy → AuthorizationService**

The exact implementation must continue to use the existing `AuthorizationService` and permission infrastructure rather than creating a second independent authorization engine.

Relationship-aware authorization must still respect:

- explicit permission grants;
- deny conditions;
- ownership;
- farm boundaries;
- field policies;
- resource status;
- current effective relationship;
- administrative privileges.

Relationship existence does not automatically grant unrestricted access.

## 13. Historical Records and Ownership Transfer

When resource ownership changes:

1. Existing records retain their original creator and provenance.
2. Historical records are not rewritten to make them appear to have been created by the new owner.
3. Previous ownership remains historically reconstructable.
4. The new owner may receive access to historical information where authorization permits.
5. Sensitive personal, financial, private, or business information does not automatically transfer merely because resource ownership changed.
6. New transactions are attributed to the users who actually create them.
7. Movement records connect the previous and new relationship states.
8. Audit records continue to preserve actual system/user activity.

The platform must therefore support:

> **Historical continuity without historical impersonation.**

A new owner can legitimately inherit access to a resource while the system still preserves who created each historical record.

## 14. User Profile Relationship History

The User profile architecture should progressively expose relationship history.

Depending on authorization, a profile may show:

### Current Relationships

- current ownership;
- co-ownership;
- leases;
- management;
- custody;
- operational relationships;
- service/advisory relationships.

### Historical Relationships

- previous ownership;
- ended leases;
- previous management/custody;
- transferred relationships;
- effective dates;
- end dates;
- status.

### Movement Summary

Where authorized, the profile may show resource movements associated with the user, including:

- sale;
- transfer;
- partial transfer;
- lease;
- inheritance;
- allocation;
- other supported movement types.

Visibility must remain authorization-aware.

The profile must not expose unrelated private information merely because a relationship exists.

## 15. Existing Resource Pages Are Upgraded, Not Replaced

Existing resource pages remain the primary user experience.

V0.3 progressively adds relationship and movement context to those pages.

For applicable resources, the UI should eventually expose:

- current relationship;
- relationship timeline;
- ownership history;
- movement timeline;
- lineage;
- supporting evidence;
- authorized historical records.

The first implementation target is the Farm page.

FarmAsset, FarmRecord, Livestock, Crop, and other applicable domains should adopt the same platform capability progressively.

The platform should avoid rewriting all resource pages simultaneously.


## 16. V0.3 Development Sequence

V0.3 implementation must proceed incrementally.

### Phase A — Finish Current Foundation

Complete the work already in progress before introducing a broad new migration.

Priority:

1. Verify `UsersService` against the 19 September 2026 checkpoint.
2. Complete the canonical user-field validation migration.
3. Run focused TypeScript and Jest validation.
4. Review the resulting diff.
5. Create a clean Git checkpoint.

No V0.3 relationship implementation should overwrite or abandon this existing work.

### Phase B — Inspect Existing Data Foundations

Before designing new Prisma models, inspect the actual current implementations of:

- `User`;
- `Farm`;
- `FarmAsset`;
- `FarmRecord`;
- audit/history/provenance;
- Registry;
- AuthorizationService;
- permission persistence;
- field-policy infrastructure;
- secure file/document infrastructure.

The new relationship architecture must integrate with these existing capabilities.

### Phase C — Introduce Relationship Foundation

Introduce the minimum compatible foundation for:

- Resource Relationship;
- Resource Movement;
- Resource Lineage;
- Relationship Evidence.

The first implementation should be intentionally small and testable.

The exact database schema must be derived from the current Prisma model and existing conventions.

The relationship foundation now includes ResourceRelationship, ResourceMovement, ResourceLineage, and ResourceEvidence persistence/resolution layers. ResourceEvidence stores controlled reference metadata and integrity information; it does not embed uncontrolled document content.

### Phase D — Integrate Farm

Farm is the first domain integration target.

During migration:

- retain `Farm.ownerId` for compatibility/current-state access;
- introduce temporal relationship records;
- preserve previous ownership;
- record movement events;
- support lease and authorized operational relationships;
- preserve historical provenance;
- connect evidence where required.

The migration must be reversible and non-destructive.

### Phase E — Authorization Integration

Extend the existing AuthorizationService so that resource relationships can participate in authorization decisions.

Do not create a parallel authorization system.

The resulting decision path should remain explicit and auditable.

### Phase F — Existing UI Upgrade

Upgrade the existing Farm/resource pages rather than replacing them.

Introduce progressive UI sections for:

- relationships;
- ownership history;
- movement;
- lineage;
- evidence;
- authorized historical records.

### Phase G — Progressive Domain Adoption

After the Farm implementation is proven, progressively adopt the capability for:

1. FarmAsset;
2. FarmRecord;
3. Livestock;
4. Crop;
5. other applicable resource domains.

Each adoption requires focused tests and a Git checkpoint.

## 17. V0.3 Non-Goals

V0.3 explicitly does **not** require:

- a complete database rewrite;
- immediate removal of `ownerId`;
- replacement of Registry;
- replacement of AuthorizationService;
- replacement of existing permission scopes;
- immediate polymorphism for every resource type;
- rewriting every resource page;
- migrating every domain simultaneously;
- rebuilding Audit from scratch;
- creating a second disconnected history framework;
- implementing every possible transfer scenario before the foundation is proven.

The goal is a reusable platform capability introduced through controlled adoption.

## 18. V0.3 CTO Guardrails

The following development sequence is preferred:

> **Existing capability → safe extension → focused test → Git checkpoint → progressive adoption**

over:

> **discard → rewrite → large migration → broad regression risk**

Additional guardrails:

1. Preserve historical provenance.
2. Never silently rewrite ownership history.
3. Never equate role with ownership.
4. Never equate ownership with authorization.
5. Never assume a farm transfer automatically transfers every asset or livestock relationship.
6. Never expose private historical information merely because resource ownership changed.
7. Keep technical audit separate from business movement history.
8. Keep relationship history separate from ordinary record version history.
9. Keep evidence references secure and authorization-aware.
10. Reuse existing Registry and Authorization infrastructure.
11. Prefer additive migrations over destructive migrations.
12. Test each coherent migration before expanding its scope.
13. Create Git checkpoints at meaningful architectural milestones.
14. Do not introduce a second implementation of an existing platform capability without proving the existing one is insufficient.

## 19. V0.3 Definition of Success

V0.3 is architecturally successful when KrishiKendram can represent, preserve, and authorize:

- current ownership;
- historical ownership;
- co-ownership;
- leases;
- management;
- custody;
- operational relationships;
- service relationships;
- full transfers;
- partial transfers;
- partial sales;
- movement history;
- resource lineage;
- supporting evidence;
- historical record provenance;
- authorization-aware access to historical information.

The system must achieve this without:

- rewriting historical creator attribution;
- destroying previous relationships;
- coupling every relationship to a single role;
- replacing the existing permission architecture;
- creating a disconnected audit/history system;
- requiring a wholesale platform rewrite.

The result should allow the platform to answer both:

> **Who has this resource now?**

and:

> **Who had this resource, relationship, or portion of it before, what changed, when did it change, and what evidence supports that change?**

---

# CTO EXECUTION DASHBOARD — V0.3 BASELINE

**Dashboard date:** 26 September 2026
**Architecture:** V0.3
**Status:** Architecture aligned — implementation ready

| Area | Status |
|---|---:|
| Development / Architecture Foundation | 90% 🟢 |
| Field Platform | 85% 🟢 |
| Authorization | ~72% 🟢/🟡 |
| Registry | ~75% 🟢/🟡 |
| Registry → Permission persistence | Complete 🟢 |
| Super Admin | 55% 🟡 |
| Audit | 40% 🟡 |
| History / Provenance | 30% 🟠 |
| Users / Auth | 70% 🟢 |
| Domain | 65–70% 🟢 |
| Frontend Platform | 35–40% 🟠 |
| AI Intake | 45% 🟡 |
| Recall | 10% 🔵 |
| Security Hardening | 35–40% 🟠 |
| Production | 20–25% 🔵 |
| Ecosystem | 10–15% 🔵 |

## Dashboard Interpretation

These percentages are intentionally retained from the V0.2/V0.3 baseline.

V0.3 does **not** artificially increase implementation percentages merely because the architecture has become clearer.

The principal V0.3 change is architectural alignment.

The most important architectural evolution is within the History / Provenance foundation, which now explicitly includes the future capability for:

- Relationship History;
- Movement History;
- Resource Lineage;
- Relationship Evidence;
- ownership succession;
- lease and custody history;
- partial transfer history;
- authorization-aware historical access.

This does not mean those capabilities are already implemented.

The dashboard therefore continues to represent implementation reality rather than architectural ambition.

As of 26 September 2026, the ResourceMovement foundation is implemented as a platform persistence and resolution layer. ResourceLineage and ResourceEvidence foundations are now also implemented and verified. Evidence provides controlled reference metadata and integrity information linked to relationships and movements. Business lifecycle creation workflows and Farm integration remain pending.

## Current V0.3 Priority Order

The current execution priority is:

1. Integrate ResourceRelationship with Farm ownership/access context while preserving `Farm.ownerId` compatibility.
2. Connect ResourceMovement, ResourceLineage, and ResourceEvidence to Farm lifecycle events.
3. Verify authorization-aware relationship resolution at Farm operation boundaries.
4. Add focused Farm integration tests and full regression coverage.
5. Extend the same platform capability to FarmAsset, FarmRecord, and Crop progressively.
6. Upgrade existing resource pages with authorized relationship, movement, lineage, and evidence history.
7. Expand to additional domains only after the Farm implementation is proven.

## V0.3 Architecture Principle

> **Ownership is a temporal relationship. Authorization is a permission decision. Movement is a business event. Lineage preserves resource continuity. Evidence supports the relationship or event. Audit records system activity. Provenance preserves historical truth.**

These concepts are related and must be connected, but they must not be collapsed into one ambiguous mechanism.

## V0.3 Final Status

**V0.3 Status: FARM LIFECYCLE INTEGRATION HARDENED — FINAL SMOKE CHECKPOINT**

The V0.3 implementation sequence has now covered the concrete Farm lifecycle: temporal ownership, governed transfer requests, full and partial transfer execution, movement, evidence, split/merge lineage, authorization-aware history, Crop relationship history, and immutable FarmRecord observation handling. Registry capability consistency has also been tightened. The remaining checkpoint is final runtime/end-to-end smoke verification and recovery validation before selecting the next real domain capability.

### 2026-09-26 — Farm child lifecycle checkpoint

The Farm lifecycle foundation now covers temporal ownership for Farm, FarmAsset,
and Crop. Farm deletion explicitly closes child relationship history before
database cascade deletion. FarmRecord remains classified as historical
observation data rather than an owned resource.

Next platform target: complete the V0.3 A/B/C promotion and recovery
checkpoint after validating the relationship-aware child access/history surfaces.

### 2026-09-26 — Relationship-aware child access/history checkpoint

FarmAsset and Crop now expose authorized relationship history through their
existing READ authorization boundaries. ResourceRelationshipService owns the
canonical history retrieval and returns domain relationship facts in effective
chronological order. FarmRecord remains historical observation/provenance data.

Current execution frontier: V0.3 A/B/C promotion validation and recovery
checkpoint.

### 26 September 2026 — V0.3 A/B/C promotion and recovery checkpoint

Development, Integration, and Canonical are synchronized with their remote main branches. Full backend regression remains 30/30 suites and 294/294 tests passing, production build passes, and git diff --check passes. Git checkpoints provide the current recovery mechanism; no additional recovery infrastructure is justified yet.

Current execution frontier: continue from the verified V0.3 relationship/history foundation into the next narrowly scoped platform capability.



### 26 September 2026 — Farm Resource Transfer Lifecycle checkpoint

The Farm integration now contains an explicit ownership-transfer lifecycle for
Farm and FarmAsset. Transfer closes the prior temporal OWNER relationship,
creates the destination OWNER relationship, and records a ResourceMovement
TRANSFER event linked to both relationship records. Optional transaction or
document references are persisted as ResourceEvidence and linked to the
transfer event and relationship history.

Ordinary create/update/delete operations deliberately do not create Movement
or Lineage records. ResourceLineage remains reserved for genuine resource
continuity events such as split, merge, derivation, or future transformations.
This preserves the V0.3 architectural separation between ownership, movement,
lineage, evidence, audit, and provenance.

Transfer implementation is isolated in FarmResourceLifecycleService so
FarmsService remains a CRUD façade and stays within the project's service-size
guardrail.

Verification: full backend regression 30/30 suites, 294/294 tests PASS;
production build PASS; git diff --check PASS.

Current execution frontier: add focused transfer lifecycle tests, expose
movement/evidence history through existing authorization-aware resource
workspaces, then implement a real split/merge lineage workflow when a concrete
resource transformation contract exists.


### 26 September 2026 — Movement/Evidence history access checkpoint

The Farm workspace API now exposes authorization-aware movement and evidence
history for Farms and FarmAssets. FarmAsset access resolves the active temporal
OWNER relationship before invoking the existing authorization policy, retaining
the legacy farm-owner fallback for resources without relationship history.

Dedicated lifecycle tests cover transfer success, inactive destinations,
evidence-reference validation, and temporal-owner history authorization.

The next UI checkpoint is to expose these histories in the existing Farm
workspace. ResourceLineage remains intentionally deferred until a concrete
split/merge/derivation transformation contract exists.

## Checkpoint — 2026-09-26
Farm and FarmAsset lifecycle history is now exposed in the existing frontend workspace. Movement and Evidence history are lazy-loaded through centralized API methods, while authorization remains enforced by the backend history endpoints. ResourceLineage remains reserved for genuine split/merge/derivation semantics and is not fabricated for ordinary CRUD or transfer events.

## Checkpoint — 2026-09-26 — ResourceLineage
The first real lineage workflow is now implemented for quantified FarmAsset stock/resource splitting. Ordinary CRUD and ownership transfer remain free of fabricated lineage. Split is transactional: source quantity decreases, a target asset is created, temporal ownership is established, a SPLIT movement is recorded, and a SPLIT_FROM lineage edge links source to target. Lineage history is authorization-aware and exposed in the FarmAsset workspace. Lineage logic is isolated in FarmResourceLineageService; FarmResourceLifecycleService remains focused on movement/evidence lifecycle concerns.

### 26 September 2026 — FarmAsset Merge Lineage checkpoint

The FarmAsset lineage workflow now supports quantified resource merging in addition to splitting. A merge requires at least two distinct quantified assets from the same farm, matching type/unit, and a common active owner. The operation is transactional: a new target asset receives the combined quantity, source assets are reduced to zero and their active relationships are terminated, a target temporal OWNER relationship is created, each source emits a MERGE movement, and each source is linked to the target with a MERGED_FROM lineage edge.

This keeps lineage reserved for genuine resource continuity transformations while preserving temporal ownership and movement history. Focused merge tests pass and the full backend regression remains green at 32/32 suites and 302/302 tests.

Current execution frontier: expose merge as a first-class FarmAsset workspace action, then complete the next domain adoption pass for FarmRecord/Crop where the lifecycle semantics are appropriate.

### 26 September 2026 — Partial Resource Transfer checkpoint

ResourceTransferRequest now supports quantified partial FarmAsset transfers through the existing temporal relationship, movement, and lineage primitives. A request for a quantity remains PENDING until the destination member accepts it (or an authorized administrator completes it). Acceptance runs atomically: the source asset quantity is reduced, a child asset is created for the transferred quantity, SPLIT movement and SPLIT_FROM lineage are recorded, the child ownership is transferred to the destination member, and the request is completed. The destination member does not require a Farm.

The lifecycle explicitly rejects zero/full-quantity transfers as partial transfers and validates units. Concurrent acceptance is guarded by an atomic request-state claim before resource mutation. The permanent Member ID remains the identity anchor for the request participants.

Verification: transfer-specific 3/3 tests PASS; full backend regression 32/32 suites and 302/302 tests PASS; production build PASS; git diff --check PASS.

Current execution frontier: expose pending transfer actions in the frontend, then unify resource timeline/history presentation across ownership, movement, split, merge, transfer, and evidence events.

### 26 September 2026 — Transfer actions + authoritative timeline checkpoint

- Added authenticated incoming-pending transfer retrieval and pending-count APIs.
- Added transfer lifecycle audit events for request, rejection, cancellation, and completion.
- Added History workspace transfer actions with Accept/Reject controls.
- History now incorporates authoritative farm-asset movement and lineage events instead of relying only on inferred created/updated timestamps.
- Inaccessible transferred assets are skipped without breaking the overall history workspace.
- Verification: backend 33/33 suites and 305/305 tests; backend production build PASS; frontend TypeScript/Vite production build PASS; git diff --check PASS.
- Execution frontier: complete transfer creation UX by Member ID/resource selection, then final lifecycle hardening and end-to-end verification.

### 26 September 2026 — Transfer creation UX checkpoint

- Added authenticated Member ID lookup for active transfer recipients, returning only the member identity fields required by the transfer workflow.
- Added History workspace transfer creation using the authenticated user's owned Farm/FarmAsset resources.
- Added full Farm transfer and quantified partial FarmAsset transfer selection; quantity is validated client-side before request creation while backend rules remain authoritative.
- Added reason capture and request submission through the existing ResourceTransferRequest API.
- Added focused Member ID resolution coverage without changing the transfer lifecycle's ownership, movement, lineage, evidence, or audit boundaries.
- Verification: transfer service 4/4 tests PASS; full backend regression 33/33 suites and 306/306 tests PASS; backend production build PASS; frontend TypeScript/Vite production build PASS; git diff --check PASS.
- Current execution frontier: final lifecycle hardening and end-to-end verification, followed by the next domain adoption pass.

### 26 September 2026 — Lifecycle hardening + runtime integration checkpoint

- Transfer request creation now rejects expired requests and invalid effective/expiry ordering before persistence.
- Transfer completion audit is written through the active Prisma transaction, keeping audit truth atomic with ownership/movement/lineage changes.
- History workspace now supports sent-transfer visibility/cancellation and transaction/document references, while retaining incoming accept/reject actions.
- Crop relationship history is incorporated into the unified operational timeline.
- Farm and FarmAsset evidence history is incorporated into the same timeline alongside movement and lineage events.
- Runtime smoke verification exposed missing Nest module wiring for the newly relationship-aware CropsService. CropsModule now imports PrismaModule and RelationshipsModule, and AuthorizationModule explicitly imports RegistryModule for its PermissionService dependency. A module-graph regression test was added so this class of startup failure is caught before runtime.
- Verification: transfer service 7/7 tests PASS; full backend regression 34/34 suites and 311/311 tests PASS; backend production build PASS; frontend production build PASS; runtime Nest startup PASS; `/api/v1/health` PASS; git diff --check PASS.
- Current execution frontier: final end-to-end lifecycle verification, then move from the Farm/Crop adoption pass into the next concrete domain lifecycle without introducing artificial movement/lineage semantics.

### 26 September 2026 — Transfer hardening + FarmAsset merge UI checkpoint

- Transfer request creation now persists the request and its audit event atomically.
- Reject and cancel now use atomic pending-state claims with transaction-bound audit events, preventing stale concurrent actions from rewriting a completed request.
- Transfer acceptance now includes expiry in the atomic claim condition as a second concurrency guard.
- FarmAsset merge is now exposed as a first-class action in the existing Farm workspace. The UI only offers quantified assets and provides a lightweight compatibility check for matching type/unit before calling the authoritative backend merge workflow.
- The merge UI remains isolated in a small component so the existing Farm page does not absorb another lifecycle implementation.
- Verification: transfer service 11/11 tests PASS; full backend regression 34/34 suites and 315/315 tests PASS; backend production build PASS; frontend production build PASS; runtime health PASS; git diff --check PASS.
- Current execution frontier: complete final runtime/end-to-end smoke coverage, then begin the next concrete domain adoption only where the domain semantics are real.

### 26 September 2026 — FarmRecord adoption alignment checkpoint

- FarmRecord remains an immutable historical observation/operational record and does not receive an ownership relationship, movement, or lineage model.
- The existing Farm workspace now sends only the canonical InputMethod values defined by the backend/Registry (MANUAL, VOICE, IMAGE, VIDEO, MIXED).
- Record descriptions are stored inside the existing required JSON data payload instead of an unsupported top-level field, preserving the current schema and avoiding a needless migration.
- Farm history now reads that observation description from the canonical data payload.
- This closes a frontend/backend contract mismatch without changing the FarmRecord persistence model or inventing new lifecycle semantics.
- Verification: FarmsService 38/38 tests PASS; frontend TypeScript/Vite production build PASS; git diff --check PASS.
- Current execution frontier: final runtime/end-to-end smoke coverage and Registry/permission consistency review before any new domain is introduced.

### 26 September 2026 — FarmRecord capability consistency checkpoint

- Registry capabilities for FarmRecord now reflect its actual lifecycle: READ and CREATE only.
- UPDATE and DELETE were removed from the declared capability/permission surface because FarmRecord is intentionally immutable historical observation data and has no corresponding mutation endpoints.
- PermissionService remains authoritative: persisted stale permission rows cannot become active resource capabilities because authorization filters against current Registry declarations.
- No database migration was introduced; the correction is additive at the Registry/authorization decision layer.
- Verification: Registry + Permission focused tests 57/57 PASS; backend production build PASS; frontend production build PASS; git diff --check PASS.
- Current execution frontier: final runtime/end-to-end smoke coverage, then close the V0.3 lifecycle checkpoint and select the next real domain capability.


### 27 September 2026 — V0.3 FINAL CLOSEOUT

V0.3 is now closed after final runtime, regression, build, and capability-consistency verification.

- Backend regression: 34/34 suites, 315/315 tests PASS.
- Backend production build: PASS.
- Frontend production build: PASS.
- Runtime `/api/v1/health`: PASS.
- `git diff --check`: PASS.
- Working tree: clean; `main` synchronized with `origin/main` at checkpoint `b8d06f5`.
- FarmRecord Registry capabilities now match its immutable READ/CREATE lifecycle.
- PermissionService continues to reject stale resource permission rows at authorization time when they are not declared by Registry.

V0.3 therefore becomes the recovered baseline for the next execution phase. No additional recovery infrastructure or speculative domain model is introduced.

### Next execution phase — V0.4 domain adoption

The next capability will be selected from a concrete lifecycle already represented by the current platform primitives. Implementation will reuse ResourceRelationship, ResourceMovement, ResourceEvidence, ResourceLineage, Registry, and Authorization rather than creating parallel lifecycle systems.

Selection rule: introduce a new domain/model only when there is an actual business lifecycle contract; otherwise extend an existing resource capability with the smallest reversible change.


### 27 September 2026 — V0.4 FarmAsset Custody Capability

The first V0.4 capability reuses the existing relationship/movement/evidence architecture for a real operational lifecycle: FarmAsset custody.

- FarmAsset now declares `ASSIGN` as a Registry capability across OWN/FARM/GLOBAL scopes.
- Active `CUSTODIAN` relationships are temporal and replaced transactionally when custody changes.
- Each custody change records a `CUSTODY_CHANGE` ResourceMovement and can carry ResourceEvidence.
- Authorization is evaluated against the active FarmAsset owner before custody mutation.
- Seed reconciliation now persists declared resource capabilities beyond CRUD for the supported `ASSIGN` action.
- No new Prisma resource model or parallel lifecycle mechanism was introduced.

Verification: backend 34/34 suites, 316/316 tests; backend build PASS; frontend build PASS; `git diff --check` PASS; authorization/Registry focused tests PASS; database seed PASS.

Current execution frontier: add focused custody-service coverage and runtime route verification, then extend only the next concrete operational lifecycle that fits the existing platform primitives.


### 27 September 2026 — V0.4 Custody Verification Close

Focused custody orchestration coverage is now in place for authorization-before-transaction behavior and successful delegation into the canonical relationship service.

- Focused custody + relationship tests: 6/6 PASS.
- Full backend regression: 35/35 suites, 318/318 tests PASS.
- Runtime health: HTTP 200.
- Protected custody route: HTTP 401 without authentication.
- Backend production build and frontend production build remain PASS.

The custody capability is therefore a verified V0.4 slice. Next work should target another concrete operational lifecycle only after inspecting whether its semantics already exist in the current platform primitives.


### 27 September 2026 — V0.4 FarmAsset Lease Lifecycle

Extended the existing FarmAsset lifecycle with leasing using already-defined platform semantics.

- Added lease validity (`validUntil`) to the existing transfer-resource DTO.
- Added FarmAsset lease orchestration with owner-aware `ASSIGN` authorization.
- Added temporal `LESSEE` relationship creation/replacement.
- Added canonical `LEASE` ResourceMovement and optional ResourceEvidence.
- Added protected `POST /farms/:farmId/assets/:assetId/lease` route.
- No new Prisma resource model or parallel lifecycle mechanism introduced.

Verification: focused Farms/Relationship tests 42/42 PASS; full backend regression 35/35 suites, 318/318 tests PASS; backend build PASS. Dedicated lease/custody service coverage: 6/6 PASS.

Next frontier: verify lease runtime boundary and then expose the completed lifecycle through the existing Farm workspace.


### 27 September 2026 — Unified Resource History Timeline checkpoint

Extended the existing History workspace to consume the lifecycle foundations already present in the platform.

- Asset history now includes temporal relationship history alongside movement, lineage, and evidence.
- Farm history now includes farm-level ResourceMovement events alongside farm evidence.
- The existing timeline remains the presentation layer; no duplicate history or lifecycle engine was introduced.
- Existing authorization-protected history APIs are reused unchanged.

Verification: frontend production build PASS; `git diff --check` PASS. Full regression/runtime verification remains deferred to the planned checking pass.

Next frontier: continue concrete lifecycle adoption only where existing relationship, movement, lineage, evidence, and authorization primitives fit; then perform the deferred full regression/runtime verification.


### 27 September 2026 — FarmAsset Split Workspace Control

Completed the frontend adoption of the existing atomic FarmAsset split lifecycle.

- Added the FarmAsset split API client.
- Added compact split controls to the existing Farm workspace asset cards.
- Quantity validation prevents zero/negative/full-source splits in the UI while the backend remains authoritative.
- Existing relationship, movement, lineage, authorization, and transaction semantics remain canonical.

Verification: FarmResourceLineageService 4/4 tests PASS; frontend production build PASS; `git diff --check` PASS.

Next frontier: continue only with the next explicit business lifecycle that fits the established platform primitives; otherwise keep the architecture stable and use the planned verification pass.

### 27 September 2026 — User Resource Relationship History checkpoint

Completed the documented User Profile Relationship History segment using the existing temporal ResourceRelationship persistence model.

- Added an authorization-protected GET /users/:id/relationships/history read path.
- History is bounded to a maximum of 200 records and ordered by relationship start time, preserving the temporal model without creating a second history system.
- Exposes relationship type/status, resource identity, validity window, termination reason, evidence reference, and attribution metadata.
- Integrated the result into the existing Users Activity workspace alongside audit activity.
- Added focused UsersService coverage for bounded relationship-history retrieval.
- No schema migration, new resource model, or parallel authorization/history mechanism was introduced.

Current execution frontier: continue concrete module adoption only where the existing platform contract is explicit; otherwise move to the planned full regression/runtime verification pass.


## 2026-09-27 — V0.5.3 Super Admin Resources Workspace

### Completed

- Added the first Super Admin Resources workspace at /app/resources.
- Workspace consumes the canonical frontend Registry contract layer rather than defining resource metadata locally.
- Resource selection is grouped by registered module and exposes model, owner, soft-delete, search/sort, features and lifecycle context.
- Capability declarations and scopes are displayed directly from Registry contracts.
- Resource fields are resolved through the centralized field-policy adapter, including resource-specific validation overrides.
- Registry transport now reuses the existing frontend API request boundary instead of maintaining a second fetch transport.
- Existing domain screens and lifecycle APIs remain unchanged.

### Verification

- Frontend TypeScript project build: PASS.
- Frontend Vite production build: PASS (2303 modules transformed).
- git diff --check: PASS.

### Next target

V0.5.4 — contract-driven platform administration expansion: modules, dependencies and governed capability/field administration using the same canonical boundary.


## 2026-09-27 — V0.5.4 Module Workspace

- Added the Super Admin Modules workspace at /app/modules.
- Module lifecycle, stable ID, dependencies and attached resources are presented from the canonical Registry contracts.
- Lifecycle transition logic remains backend-owned by ModuleLifecycleService; no frontend lifecycle engine or mutation model was introduced.
- Existing module/resource definitions remain declarative and centralized.

Next target: V0.5.5 capability and field administration using the same contract boundary.


## 2026-09-27 — V0.5.5 Capability + Field Administration

### Completed

- Added the Super Admin Capabilities & Fields workspace at /app/capabilities.
- Exposed the canonical Module → Resource → Capability/Scope → Field contract in one workspace.
- Added resolved field-policy inspection using reusable field definitions and permitted resource overrides.
- Tightened the frontend field-policy adapter so FIXED fields and non-declared override characteristics are not treated as mutable UI policy.
- Kept backend Registry, PermissionService and AuthorizationService as the authoritative owners; no second policy engine or speculative persistence layer was introduced.

### Verification

- Frontend TypeScript/Vite production build: PASS (2305 modules transformed).
- git diff --check: PASS.

### Next target

V0.5.6 platform administration integration: connect capability/field visibility to existing permission and module-control surfaces without duplicating backend authority.


## 2026-09-27 — V0.5.6 Visual Intelligence Layer + Performance Control

### Completed

- Added an additive visual layer to the application shell without dismantling existing screens or workflows.
- Added ambient depth, subtle AI-accented light, fine-grain texture, content entrance motion, and refined shell shadows through centralized CSS.
- Added a persistent Visual Effects control in Appearance settings so users can disable ambient motion, glow, depth and related transitions on constrained devices.
- Preserved existing light/dark modes and Krishi/Ocean/Harvest/Midnight colour themes.
- Added reduced-motion handling through the platform preference as an additional accessibility safeguard.
- Kept visual effects cosmetic only: no business decision, authorization rule, AI result or backend contract is implied by the visual layer.

### Verification

- Frontend TypeScript build: PASS (tsc -b).
- git diff --check: PASS.
- Vite production bundling was attempted but the connected terminal currently resolves Node/npm through the Windows interop toolchain while the repository dependencies are Linux/WSL-oriented; Vite reported a missing native Rolldown binding. No dependency tree or lockfile was altered to work around this environment issue.

### Standing UI requirement

The visual intelligence layer now applies to the entire application incrementally. Future screens should inherit the same AI-ready visual language, responsive depth and performance-off path rather than receiving isolated redesigns.

### Next target

V0.5.6 platform administration integration, while continuing the visual system through existing and new screens without dismantling domain UI.


## 2026-09-27 — V0.5.6 Platform Administration Integration

- Connected the Super Admin landing dashboard to the canonical frontend Registry contract boundary.
- Added live Registry-backed counts for modules, resources, declared capabilities and field contracts.
- Added an AI-ready platform context panel that describes the Registry-backed context without fabricating AI analysis or recommendations.
- Existing Resources, Modules and Capabilities workspaces remain the detailed control surfaces; the dashboard is now their platform-level entry point.
- Backend Registry remains authoritative and frontend data remains presentation-only.

Verification: TypeScript build PASS; git diff --check PASS. Vite production bundling remains environment-blocked by the mixed Windows/WSL dependency environment and missing native Rolldown binding documented in the previous checkpoint.


## 2026-09-27 — V0.5.6 Permission Administration Surface

- Added a Registry-declared `permission` platform resource with READ/GLOBAL capability.
- Added a protected `GET /api/v1/platform/permissions` administration surface backed by the existing PermissionService and AuthorizationService.
- Added a read-only Super Admin Permission Matrix workspace at `/app/permissions` showing persisted permission scope, role assignments and field effects.
- No second authorization engine was introduced; backend Authorization remains the sole decision engine.
- The new permission capability participates in the existing additive Registry/seed reconciliation path so ADMIN and SUPER_ADMIN receive declared GLOBAL capability access.
- Frontend TypeScript verification passes. Backend TypeScript verification still reports two pre-existing unrelated test compile errors in FarmAsset custody/FarmsService specs; no new error was reported from the permission administration changes.

Next: continue platform administration integration and progressively expose safe control actions only where their existing backend mutation/audit paths are already authoritative.

### V0.5.6.1 — Platform administration continuation

- **Roles workspace:** `/app/roles` now exposes persisted role-to-permission coverage from the protected Permission Administration API.
- **Module operational status:** `GET /api/v1/registry/modules/status` exposes the existing ModuleLifecycleService evaluation, including lifecycle state, operational state, and unavailable dependencies.
- **Architecture guardrail:** role presentation does not become a second authorization engine, and module lifecycle presentation does not become a second frontend lifecycle engine.
- **Lifecycle mutation guardrail:** current registry module definitions are in-memory/static contracts; no fake persistence controls were added. Mutation will be introduced only when a canonical persisted lifecycle owner exists.

## 2026-09-27 — V0.5.6.2 Audit administration

- Added protected Super Admin audit visibility at `GET /api/v1/platform/audit/recent`.
- Added the read-only `/app/audit` workspace using the canonical platform AuditService.
- Registered the `platform.audit` resource with READ/GLOBAL capability so authorization remains centralized.
- No second history/audit engine was introduced; this exposes the existing audit stream.

## 2026-09-27 — V0.5.6.3 Registry-Permission Reconciliation

The platform administration boundary now has a read-only reconciliation path between Registry-declared resource capabilities and persisted resource permissions. It reuses RegistryService and PermissionService and remains behind the existing platform permission authorization path.

### Completed

- Added GET /platform/permissions/reconciliation.
- Compared every Registry capability/scope against persisted resource permission rows.
- Reported declared, covered, missing, and stale entries without mutating authorization state.
- Preserved AuthorizationService as the only runtime authorization decision engine.
- Added no Prisma model and no second audit/history engine.

### Next target

V0.5.6.4 platform coverage dashboard using the existing Registry, permission, module-status, and audit contracts.

## 2026-09-27 — V0.5.6.4 Platform Coverage Dashboard

The Super Admin landing workspace now surfaces platform health from existing canonical contracts: Registry modules/resources, module lifecycle status, persisted permissions, Registry-permission reconciliation, and recent audit activity. The dashboard is read-only and does not introduce a second control plane.


## V0.5.7 — Registry/Permission Administration Hardening — 27 Sep 2026

- Live Prisma seed/reconciliation executed successfully against the current database.
- Registry-declared CRUD/ASSIGN capabilities are reconciled through the canonical PermissionService path.
- User-specific administrative capabilities (READ_ACTIVITY, READ_HISTORY, RESTORE) remain intentionally explicit until generalized capability persistence is expanded; no duplicate authorization engine introduced.
- Permission reconciliation remains read-only and reports declared, covered, missing, and stale persisted resource permissions.
- Verification: PermissionService 17/17; backend production build PASS; frontend production build PASS; git diff --check PASS; working tree clean.
- Generated backend/frontend build artifacts were root-owned from an earlier environment run; ownership was corrected at the WSL filesystem level. No application source workaround was added.

## 2026-09-27 — V0.5.8 Crop Module Completion Gate

The Crop module has passed its current architecture and delivery gate without introducing a second lifecycle or authorization path.

- Canonical Crop mutation ownership remains in CropsService.
- AI Intake delegates Crop persistence to CropsService.createFromIntake().
- Authorization occurs before protected Crop payload access and before Registry validation.
- Crop names use centralized Registry field validation/normalization.
- Crop ownership relationships are created and terminated through the canonical relationship service.
- Archive is implemented as the existing soft-delete lifecycle; no speculative duplicate restore engine was introduced.
- Frontend Crop workspace is connected to the canonical Crop API and relationship-history surface.
- Verification: Crop/module focused backend tests 17/17; frontend production build PASS.

### Next target

V0.5.9 — Intake/FarmRecord completion gate and module-wide history/provenance verification.

## 2026-09-27 — V0.5.9 Intake/FarmRecord Completion Gate

Intake/FarmRecord passed the current completion gate. Intake remains an interpretation boundary only: authorization occurs before extraction, Crop mutations delegate to CropsService, and FarmRecord persistence delegates to FarmsService.addRecord(). FarmRecord remains immutable historical data with Registry-defined READ/CREATE only; no UPDATE/DELETE lifecycle was introduced.

- FarmRecord Registry contract: READ + CREATE, OWN/FARM/GLOBAL.
- FarmRecord validation/normalization remains centralized in the Registry-backed FarmsService path.
- Original intake content remains preserved in the record data payload through the extractor's \raw value.
- Activity/History frontend already surfaces FarmRecord input method and record context.
- Verification: IntakeService 8/8 focused tests; Crop gate 17/17 remains green; frontend production build PASS.

### Next target

V0.5.10 — Farm module completion gate: farm lifecycle, asset/record/crop composition, relationship/movement/history consistency, and Super Admin contract coverage.

## 2026-09-27 — V0.5.10 Farm Module Completion Gate

The Farm module has passed the current completion gate without introducing a second lifecycle, authorization, or history path.

- Farm lifecycle remains canonical in `FarmsService` and `FarmResourceLifecycleService`.
- FarmAsset custody/lease lifecycles use the existing relationship, movement, lineage, and evidence primitives.
- FarmAsset lineage/merge/split behavior remains centralized in `FarmResourceLineageService`.
- FarmRecord remains immutable historical observation/provenance data; no artificial UPDATE/DELETE lifecycle was introduced.
- Farm and child access remain behind centralized Authorization/Registry contracts.
- Frontend Farm workspace remains connected to the canonical APIs and lifecycle surfaces.
- Verification: Farm-focused backend tests 66/66; full backend regression 36 suites / 325 tests; backend TypeScript no-emit PASS; frontend TypeScript PASS; frontend production build PASS.
- Two stale Farm spec contracts were reconciled with the current service/DTO signatures; no production implementation change was required.

### Next target

V0.5.11 — application-wide runtime lifecycle verification and module coverage reconciliation, using existing contracts only.

## 2026-09-27 �w^~)�t V0.5.11 Application Runtime Verification

The application-wide runtime verification segment is closed using the existing contracts only.

- Added reproducible E2E smoke coverage for the versioned health endpoint, canonical Registry module/lifecycle surfaces, protected Farm access, and protected platform permission administration.
- Discovered and corrected a real authorization boundary defect: Permission administration now uses the existing JwtAuthGuard before invoking AuthorizationService, preventing unauthenticated requests from reaching authorization with an undefined user and returning 500.
- Registry lifecycle status is verified through the canonical ModuleLifecycleService contract; no duplicate coverage model was introduced.
- Live runtime verification confirmed the API health endpoint and Registry endpoints respond successfully, while protected Farm access rejects unauthenticated requests with 401.
- Verification: E2E smoke 4/4; full backend regression 36 suites / 325 tests; backend TypeScript no-emit PASS; frontend TypeScript PASS; frontend production build PASS.

### Next target

V0.5.12 �w^~)�t application-wide module coverage reconciliation and remaining runtime contract hardening, using existing Registry, authorization, lifecycle, audit, relationship, and frontend contracts only.

## 2026-09-27 �w^~)�t V0.5.12 Registry Coverage Reconciliation

The Registry coverage reconciliation segment is closed.

- Added executable invariants proving every declared resource references a registered module.
- Added executable invariants proving legacy permission declarations remain covered by first-class capabilities and every declared capability has valid, registered scopes.
- The test deliberately treats first-class capability metadata as the canonical contract while preserving legacy permission metadata during migration; newer capability actions such as READ_ACTIVITY/READ_HISTORY are therefore not incorrectly forced into the legacy list.
- No new Registry, authorization, or persistence abstraction was introduced.
- Verification: full backend regression 36 suites / 327 tests; backend TypeScript no-emit PASS; frontend TypeScript PASS; frontend production build PASS; diff check PASS.

### Next target

V0.5.13+�u���T runtime module/API coverage reconciliation across the remaining application surfaces, with production-route smoke checks and no duplicate contracts.

## 2026-09-27 — V0.5.13 Runtime Module/API Coverage Reconciliation

The remaining high-value application API boundaries now have runtime smoke coverage using existing contracts only.

- Added E2E checks for Auth, Users, Crops, Intake, Resource Transfer requests, and Audit in addition to the existing Health, Registry, Farm, and permission-administration checks.
- Protected surfaces consistently reject unauthenticated access with HTTP 401 at the runtime boundary.
- No duplicate API abstraction, authorization path, persistence model, or lifecycle model was introduced.
- Verification: E2E 10/10; full backend regression 36 suites / 327 tests; backend TypeScript PASS; frontend TypeScript PASS; frontend production build PASS; diff check PASS.
- Existing frontend bundle-size warning remains non-blocking and is not being expanded into this milestone.

### Next target

V0.5.14 — authenticated runtime happy-path verification for the smallest stable read contracts, reusing existing test fixtures and avoiding mutation-heavy E2E coverage unless it catches a real contract gap.

## 2026-09-27 — V0.5.14 Authenticated Runtime Happy-Path Verification

The authenticated runtime happy-path segment is closed using existing fixtures and canonical contracts only.

- Added E2E verification for an authenticated `/api/v1/auth/me` read using an existing active user and the application's canonical JwtService.
- Added E2E verification for an authenticated `/api/v1/farms/my` collection read using an existing active Farmer with an existing Farm relationship.
- The tests intentionally avoid creating, mutating, or deleting test users/farms; no mutation-heavy E2E infrastructure was introduced.
- Authorization remains the existing centralized boundary; the runtime checks exercise the real JWT and authorization path rather than bypassing it with mocked guards.
- Verification: E2E 12/12; full backend regression 36 suites / 327 tests; backend build PASS; frontend TypeScript + production build PASS.
- The existing frontend bundle-size warning remains non-blocking and is not expanded into this milestone.

### Next target

V0.5.15 — authenticated read coverage for the next smallest stable domain surfaces, only where existing fixtures and authorization contracts already support it; otherwise proceed to the planned UI/runtime integration pass without introducing new infrastructure.

## 2026-09-27 — V0.5.15 Authenticated Read Coverage

The next authenticated read contract is closed using existing fixtures and authorization contracts only.

- Added E2E verification for the protected Crop collection read (`/api/v1/crops`) using an existing active authorized user and an existing Crop fixture.
- No mutation-heavy E2E setup, new fixture framework, or alternate authorization path was introduced.
- Verification: E2E 13/13; the preceding full backend regression remains 36 suites / 327 tests; backend/frontend production builds remain green from the preceding gate.

### Next target

V0.5.16 — authenticated read coverage for relationship/transfer and history surfaces where existing fixtures permit it; otherwise begin the planned UI/runtime integration pass.

## 2026-09-27 — V0.5.16 Authenticated Transfer Read Coverage

Relationship/transfer runtime read coverage is now closed for the currently stable transfer-request surface.

- Added authenticated E2E coverage for incoming and outgoing resource-transfer request reads using an existing active user.
- The test exercises the real JWT boundary and existing transfer-request controller/service; it does not create or mutate transfer fixtures.
- Empty collections are valid and are asserted as arrays, so this milestone does not depend on seeded transfer-request data.
- Verification: E2E 14/14; no new fixture framework or alternate authorization path introduced.

### Next target

V0.5.17 — authenticated history/relationship read coverage where a clean existing route and authorization contract are available; otherwise move into the planned UI/runtime integration pass.


## 2026-09-27 — V0.5.17 Authenticated History/Relationship Read Coverage

The authenticated history/relationship read segment is now closed using existing routes, fixtures, and authorization contracts only.

- E2E verifies /api/v1/users/:id/history for an existing active user.
- E2E verifies /api/v1/users/:id/relationships/history for the same existing active user.
- The checks exercise the real JWT and existing authorization/relationship services; no alternate authorization path, fixture framework, or mutation-heavy setup was introduced.
- Empty collections remain valid runtime results; the contract being verified is the authenticated collection boundary.
- Verification: E2E 15/15; full backend regression 36 suites / 327 tests; backend TypeScript no-emit PASS; frontend TypeScript PASS; frontend production build PASS; git diff --check PASS.
- The existing frontend bundle-size warning remains a future performance item and is not expanded into this checkpoint.

### Next target

Proceed to the planned **cross-module UI/runtime coverage and compatibility pass**, using existing APIs and centralized capability/field-policy presentation without introducing duplicate backend rules or new infrastructure.


## 2026-09-27 — V0.5.18 User History UI/Runtime Integration

The canonical UserHistory read contract is now connected to the existing History workspace. The frontend does not create a parallel history model: it consumes `GET /api/v1/users/:id/history`, maps versioned user changes into the existing lifecycle timeline, and retains ResourceRelationship history as the separate relationship stream.

- Added the typed `UserHistoryEvent` frontend contract matching the backend UserHistory response.
- Added the centralized `api.userHistory()` client method.
- HistoryPage now loads user history alongside farms, crops, transfers, and user relationship history.
- User history entries are rendered as timeline events with action, version, timestamp, changed fields, and actor context.
- Because User `READ_HISTORY` is currently a GLOBAL administrative capability, the user-history request is fail-soft for non-administrative users; their authorized relationship/lifecycle history remains available instead of the page failing on a legitimate 403.
- No backend behavior, authorization rule, persistence model, or duplicate history engine was introduced.
- Frontend TypeScript: PASS.
- Frontend production build: PASS; 2311 modules transformed.
- Backend TypeScript no-emit: PASS.
- Full backend regression: 36/36 suites, 327/327 tests PASS.
- `git diff --check`: PASS.
- Existing frontend bundle-size warning remains a future performance item and is not expanded into this milestone.

### Next target

**Cross-module UI/runtime coverage and compatibility pass** across the completed contracts, prioritizing real integration gaps and preserving the existing compact/futuristic UI rather than redesigning working surfaces.


## 2026-09-27 — V0.5.20 UI Compatibility & Runtime Readiness

### COMPLETE

The cross-module UI/runtime completion pass is closed for the current scope without redesigning stable surfaces.

- Verified the shared shell has responsive mobile navigation, horizontal overflow protection, safe-area handling, reduced-motion support, and an explicit visual-effects off path.
- Added accessible labels to the mobile navigation open/close controls.
- Reviewed major page loading, empty, and error-state coverage; existing patterns are sufficient, so no duplicate global retry framework was introduced.
- Runtime API health verified: /api/v1/health returned status ok.
- Frontend TypeScript and production build PASS; 2311 modules transformed.
- git diff --check PASS; working tree clean after checkpoint.
- Existing ~608 kB frontend bundle warning remains a deliberate future performance item.

### Next execution target

**Production hardening pass:** exercise the remaining backend/frontend runtime boundaries, focusing on real defects, security/authorization regressions, and release checks—not speculative infrastructure.


## 2026-09-27 — V0.5.21 Production Hardening

### COMPLETE

The first production-hardening pass is closed with concrete runtime/security improvements only.

- Restricted backend CORS to the configured origin allowlist instead of reflecting arbitrary origins.
- Added configurable `CORS_ORIGINS`; development defaults remain compatible with the frontend on port 4000.
- Added auth-endpoint throttling using the existing NestJS throttler dependency: register 5/minute, login 10/minute, refresh 20/minute.
- Existing JWT expiry and active-user checks remain enforced; no duplicate session/auth system was introduced.
- Backend TypeScript no-emit: PASS.
- Full backend regression: 36/36 suites, 327/327 tests PASS.
- Frontend TypeScript: PASS.
- Frontend production build: PASS; 2311 modules transformed.
- Runtime health: PASS.
- CORS runtime check: PASS for configured frontend origin.
- `git diff --check`: PASS.

### Next execution target

**Release-readiness verification:** validate the hardened auth/runtime paths against the live development stack, then close the remaining release checklist items without expanding scope into speculative infrastructure.


## 2026-09-27 — V0.5.22 Runtime Workspace & CORS Closure

### COMPLETE

Release-readiness verification exposed and closed two runtime issues outside ordinary unit coverage.

- The canonical workspace is `/home/jj/Dev/KrishiKendram`; development helper commands were still targeting the retired `KrishiKendram-Development` copy and were redirected to the canonical workspace.
- A live Nest startup check initially exposed stale-module wiring in the retired copy; the canonical workspace already contains the required `RelationshipsModule` import for `CropsService`.
- CORS now uses an explicit origin callback against the configured allowlist rather than relying on array reflection behavior.
- The hardened auth/CORS changes compile and the full backend regression remains 36/36 suites, 327/327 tests PASS.
- The current workspace starts through Nest application initialization successfully with all major routes mapped.

### Next execution target

**Release-readiness sweep:** perform one final canonical-workspace verification of backend health, frontend build, repository cleanliness, and checkpoint state, then move to the next product milestone.


## 2026-09-27 — V0.5.23 Transfer Evidence & Temporal UX Closure

### COMPLETE

Transfer requests now preserve the same evidence and temporal context as direct resource lifecycle transfers.

- Transfer-request DTO accepts evidence reference type/value, document number and issuer.
- Transfer request creation persists a single `ResourceEvidence` record and links it through the existing `evidenceId` relation.
- Acceptance reuses that evidence record when creating the ownership transfer relationship and movement; partial farm-asset transfers also attach the evidence to the transfer movement.
- History workspace now exposes optional effective-from and expiry times plus evidence type/reference/document/issuer fields.
- Existing authorization, audit, relationship, movement and lineage foundations were reused; no duplicate evidence system was introduced.
- Backend TypeScript: PASS.
- Full backend regression: 36 suites / 328 tests PASS.
- Transfer request focused coverage: 12 tests PASS, including evidence persistence/reuse.
- Frontend TypeScript and production build: PASS; 2311 modules transformed.
- `git diff --check`: PASS.

### Next execution target

Continue product-domain completion from the existing lifecycle foundation, prioritizing concrete missing user-facing workflows and cross-module integration over speculative infrastructure.


## 2026-09-28 — V0.5.25 Contextual FarmAsset Transfer Handoff

### COMPLETE

FarmAsset transfer initiation is now reachable directly from the Farm workspace without duplicating the canonical transfer workflow.

- Added a contextual transfer action to each FarmAsset card.
- The action routes to the existing History transfer composer with the exact `farmAsset:<id>` resource preselected through the URL.
- Reused existing member lookup, partial/full quantity validation, transaction/evidence fields, effective/expiry dates, and transfer approval/acceptance flow.
- No new backend endpoint, authorization rule, persistence model, or transfer abstraction was introduced.

### Verification

- Frontend TypeScript: PASS.
- Frontend production build: PASS; 2311 modules transformed.
- Existing ~616 kB bundle warning remains deferred to the dedicated performance/code-splitting pass.
- Product-code diff is limited to `HistoryPage.tsx` and `FarmsPage.tsx`.

### Next execution target

Continue the next concrete product-domain/runtime gap, prioritizing lifecycle completeness and user-facing discoverability while preserving the centralized transfer, relationship, movement, lineage, evidence, and authorization foundations.


## 2026-09-28 — V0.5.26 Contextual Farm Transfer Handoff

### COMPLETE

Whole-farm transfer initiation now has the same contextual handoff as FarmAsset transfer.

- Added a Farm card transfer action that routes to the existing History transfer composer with `farm:<id>` preselected.
- Reused the canonical transfer workflow and its existing authorization, evidence, temporal, acceptance, rejection and administrative approval paths.
- No backend change or duplicate transfer UI was introduced.

### Verification

- Frontend TypeScript: PASS.
- Frontend production build: PASS; 2311 modules transformed.
- Existing ~616 kB bundle warning remains deferred to the dedicated performance/code-splitting pass.

### Next execution target

Continue the next concrete product-domain/runtime gap without reopening completed platform foundations.


## 2026-09-28 — V0.5.27 FarmRecord History Handoff

### COMPLETE

FarmRecord entries now expose direct contextual navigation into the unified History workspace.

- Each record has a compact history action.
- The action searches the existing unified timeline using the record title/category/identifier.
- No new record-history model or endpoint was introduced.
- This preserves the existing FarmRecord authorization, audit/history and unified timeline foundations.

### Verification

- Frontend TypeScript: PASS.
- Frontend production build: PASS; 2311 modules transformed.
- Existing ~616 kB bundle warning remains deferred to the dedicated performance/code-splitting pass.
- `git diff --check`: PASS.

### Next execution target

Continue the next concrete product-domain/runtime gap without reopening completed platform foundations.


## 2026-09-28 — V0.5.28 Relationship-Aware FarmAsset Ownership Enforcement

### COMPLETE

The FarmAsset authorization boundary now resolves the active OWNER relationship before evaluating ownership-scoped actions. This closes a concrete temporal-ownership gap where a transferred asset could still use the parent farm owner as the ownership context for update, delete, or relationship-history access.

- Added one small FarmsService ownership resolver that prefers the active FarmAsset OWNER relationship and falls back to the farm owner only when no active resource relationship exists.
- Applied the resolver to FarmAsset relationship-history, update, and delete authorization paths.
- Preserved the existing FARM-scope access path and centralized AuthorizationService; no new authorization engine or relationship model was introduced.
- Added a regression test proving a transferred FarmAsset uses its current relationship owner for UPDATE authorization.

### Verification

- FarmService focused regression: 39/39 tests PASS.
- Backend build: PASS.
- Frontend production build: PASS; 2311 modules transformed.
- Working tree changes are limited to the concrete authorization fix, regression test, and execution records.

### Next execution target

Continue the concrete product-domain/runtime audit, prioritizing real correctness or user-facing integration gaps and avoiding speculative infrastructure.


## 2026-09-28 — V0.5.29 Relationship-Aware FarmAsset Split Authorization

### COMPLETE

FarmAsset split now uses the active temporal OWNER for both the source UPDATE authorization and the newly created target CREATE authorization. This closes a concrete post-transfer inconsistency where the source asset used the current owner but the split target authorization still used the legacy farm owner.

- Reused the existing ResourceRelationship lookup and AuthorizationService.
- No new model, endpoint, permission layer, or UI was introduced.
- Added a focused regression for a transferred FarmAsset split.
- Verification: FarmResourceLineageService 5/5 tests PASS.

### Next execution target

Continue the same bounded temporal-ownership audit across remaining concrete FarmAsset lifecycle operations.

### V0.5.30 — Crop Temporal Ownership Authorization Alignment
- Crop READ, UPDATE, archive, and relationship-history authorization resolves the active `resourceRelationship` OWNER first, falling back to the parent farm owner only when no active Crop OWNER relationship exists.
- Crop creation semantics remain farm-owned; no unsupported Crop transfer endpoint was introduced.
- Focused CropService regression suite: 15/15 passed.

### V0.5.31 — Crop Restore Ownership Continuity
- Crop restore now resolves the last recorded OWNER relationship before authorization and re-establishes that owner after restore, falling back to the parent farm owner only when no ownership history exists.
- Added regression coverage for restoring a transferred/temporally owned Crop.
- CropService regression: 16/16 passed; backend build completed successfully.

### V0.5.32 — Central Ownership Transfer Temporal Integrity
- Centralized `ResourceRelationshipService.transferOwnerRelationship` now rejects backdated transfers before the active ownership start and duplicate destination ownership.
- Regression coverage and backend build passed; no module-specific transfer bypass introduced.

### V0.5.33 — Farm Transfer Uses Temporal Owner
- Farm transfer authorization and farm movement/evidence history now resolve the active OWNER relationship, falling back to the denormalized farm owner only for legacy records.
- Added regression coverage for transferred farms; lifecycle tests and backend build pass.

### V0.5.34 — Farm Lifecycle Uses Temporal Owner
- Farm READ, UPDATE, DELETE, FarmAsset CREATE, and FarmRecord CREATE authorization now resolve the active Farm OWNER relationship before applying OWN scope.
- The denormalized `Farm.ownerId` remains a legacy fallback and response/storage field; the temporal relationship is authoritative for authorization.
- Added regression coverage for transferred Farm READ authorization.
- FarmsService regression: 40/40 passed; backend build passed.

### V0.5.35 — Custody and Lease Temporal Integrity
- Central relationship operations now reject custodian changes and lease replacements backdated before the active relationship start.
- Existing return/end operations already enforced the same temporal boundary; this closes the remaining replacement-path inconsistency.
- RelationshipService regression: 8/8 passed; backend build passed.

### V0.5.36 — Lineage Split/Merge Temporal Integrity
- FarmAsset split and merge now reject effective dates before the active source ownership start.
- This prevents lineage and ownership history from being backdated ahead of the source temporal relationship.
- FarmResourceLineageService regression: 7/7 passed; backend build passed.

### V0.5.37 — Partial Transfer Temporal Integrity
- Partial FarmAsset transfer acceptance now verifies the active source ownership start before creating the split target or movement/lineage records.
- Added regression coverage; TransferRequestService 15/15 passed and backend build passed.

### V0.5.38 — Relationship Creation Bypass Audit
- Audited all backend ResourceRelationship write sites.
- All production relationship creation paths route through ResourceRelationshipService.createOwnerRelationship or the central relationship operations; no direct module-level OWNER creation bypass was found.
- FarmRecord remains intentionally farm-owned without a separate temporal OWNER relationship.

### V0.5.39 — Transfer Movement Temporal Integrity
- Central ownership transfer now rejects effective dates before the latest recorded movement for the resource.
- This complements the active ownership-start guard and prevents transfer history from becoming chronologically out of order.
- RelationshipService regression: 9/9 passed; backend build passed.

### V0.5.40 — Lifecycle Closure Integrity Audit
- Audited Farm, FarmAsset, and Crop destructive lifecycle closure paths.
- Farm deletion terminates Farm ownership and all open child FarmAsset/Crop relationships in the same transaction; FarmAsset deletion and Crop archive also terminate their open relationships atomically.
- No additional lifecycle closure bypass was found in the audited paths.
- Cross-domain regression set: 4 suites / 47 tests passed.

### V0.5.41 — Authorization Matrix Final Sweep
- Audited controller/service authorization entry points across Users, Farms, Crops, Intake, transfers, permissions and audit administration.
- Confirmed resource decisions flow through the centralized AuthorizationService; privileged platform endpoints use authorization checks.
- Hardened the audit administration controller with the JWT guard so unauthenticated requests cannot reach its authorization layer.
- Authorization regression: 7 suites / 99 tests passed; backend build passed.

### V0.5.42 — API Contract & DTO Validation Sweep
- Confirmed global ValidationPipe uses whitelist, transformation, and forbidNonWhitelisted.
- Hardened transfer-request required identifiers with non-empty validation, preventing blank resource/user identifiers from crossing the API boundary.
- Existing date, enum, numeric and nested object validations remain in place.

### V0.5.43 — History / Provenance Completeness Sweep
- Audited AuditEvent, UserHistory, ResourceRelationship, ResourceMovement, ResourceLineage, ResourceEvidence, and transfer-request history paths.
- Confirmed actor attribution, timestamps, reasons, transaction/evidence references, relationship chronology, movement chaining, and lineage provenance are represented by the current domain records.
- Confirmed transfer acceptance/rejection/cancellation/approval events are transactionally audited where applicable.
- No isolated history/provenance bypass requiring a new parallel history subsystem was found.

### V0.5.44 — Frontend ↔ Backend Integration Sweep
- Audited the canonical frontend API client against current NestJS controller routes for auth, farms, crops, assets, records, intake, history, movement, lineage, evidence, custody, lease, and transfer workflows.
- Confirmed transfer-request routes and history endpoints used by the current History workspace match the backend contract.
- No fake endpoint or parallel workflow was found; the existing large-bundle warning remains a dedicated performance-pass item.

### V0.5.45 — Frontend Workflow Completion
- Closed the real contextual transfer-entry gap: Farm and FarmAsset Send actions now arrive at History with the selected resource preserved in the transfer form.
- Verified Farm, FarmAsset, FarmRecord, Crop history navigation, loading/error/empty states, and transfer accept/reject/cancel/admin approval wiring against live API contracts.
- No duplicate transfer workflow introduced.

### V0.5.46 — Cross-module production regression sweep
- Ran the focused Farm → FarmAsset → Crop → FarmRecord → Relationship → Movement → Lineage → Evidence → Transfer → History regression surface.
- Result: 27 suites / 234 tests passed; backend production build passed.
- Frontend production build passed: 2311 modules; existing single 616.28 kB JS chunk warning remains deferred to the planned performance pass.
- No cross-module regression gap requiring a code change was found; completion pass remains aligned with the blueprint and avoids duplicate workflows.

### V0.5.47 — Performance and device-compatibility pass
- Route-level lazy loading now keeps admin and workspace pages out of the initial frontend bundle until requested.
- Farms animation import is aligned with the existing Motion dependency; no second animation API was introduced.
- Visual effects remain user-toggleable and OS reduced-motion aware; no UI teardown or feature removal.
- Frontend build now emits a 440.82 kB initial JS chunk plus route chunks, down from the previous 616.28 kB single chunk; existing warning is no longer emitted.
### 2026-09-28 V0.5.49 Release Completion Audit

- Backend full regression: 36 suites / 343 tests passed.
- Frontend production build: 2,311 modules transformed; 440.82 kB initial JavaScript / 140.68 kB gzip.
- Production Compose configuration validated successfully.
- Production backend Docker image built successfully with explicit OpenSSL support for Prisma runtime detection.
- Prisma migration history is present; production deployment uses the explicit `prisma migrate deploy` operator step rather than automatic startup migration.
- Source TODO/FIXME audit returned no matches under backend/src or frontend/src.
- Dependency audit findings remain a controlled security-pass item; no blind force upgrade is permitted where it would change the Prisma dependency line.
- Integration and Development repositories were synchronized from the canonical deployment checkpoint.

Release rule: do not introduce new architecture unless a concrete regression or missing product capability is demonstrated.


## 2026-09-28 — V0.5.50 Frontend Launcher Hardening

### COMPLETE

- Hardened `start-frontend.sh` against PATH differences between the Windows host and WSL development environment.
- Launcher now prefers the active npm executable and falls back to the canonical Node 24 user installation.
- Existing frontend port, Vite workflow, and application code remain unchanged.
- Verification: shell syntax and repository diff checks passed; checkpoint committed as `2a8935b`.

### Next execution target

Continue concrete release/runtime verification and product-domain gaps; do not reopen completed architecture foundations without a demonstrated defect.

### V0.5.51 — Production Runtime and Dependency Security Hardening

- Corrected the backend production start script to the actual compiled artifact dist/src/main.js and verified production startup successfully.
- Backend: 36 suites / 343 tests passed; Prisma schema valid; 18 migrations up to date.
- Frontend: 2,311 modules transformed; 441.17 kB initial JavaScript / 140.71 kB gzip.
- Production dependency audit: 0 vulnerabilities for backend and frontend; backend dev-tooling advisories fixed at patch level.
- Checkpoint: 4d6fb94.

### V0.5.52 — Authenticated E2E Runtime Revalidation

- Warm authenticated E2E smoke: 15/15 passed after the V0.5.51 hardening checkpoint.
- Cold-run timeout was reproduced once and cleared on immediate warm rerun; no application change was justified.
- Docker image revalidation was attempted but not used as a release blocker because the changed packages are development-only and the production image gate already passed in V0.5.49.

### V0.5.53 — System Workspace Completion

- Admin System workspace is now functional rather than a placeholder.
- Appearance controls reuse the canonical theme store and remain local/presentation-only.
- System page is lazy-loaded; frontend build passes with 431.04 kB initial JS / 137.46 kB gzip.

## 2026-09-29 — V0.5.54 FarmAsset Lifecycle Route Verification

The deferred runtime boundary verification for the completed FarmAsset custody/lease/split/merge lifecycle is now closed.

- Added E2E protection checks for custody assignment, custody return, lease creation, lease end, asset split, and asset merge routes.
- All newly covered lifecycle entry points reject unauthenticated requests at the JWT boundary with HTTP 401.
- No alternate authorization path, persistence model, fixture framework, or duplicate lifecycle engine was introduced.
- Verification: authenticated application E2E **17/17 passed**; frontend production build **2,312 modules**, initial JavaScript **431.04 kB / 137.46 kB gzip**; `git diff --check` passed.

### Next execution target

Select the next concrete product-domain capability from an explicit business contract. Reuse the established Registry, Authorization, ResourceRelationship, ResourceMovement, ResourceLineage, ResourceEvidence, and History foundations; do not introduce speculative infrastructure or duplicate lifecycle systems.

---

## 2026-09-30 - Universal Audit / History Integrity Amendment

The Audit/History foundation is **implemented but not yet universally complete**. Existing AuditEvent, AuditService, transaction-bound audit creation, UserHistory, resource relationship history, movement history, lineage history, evidence history, and the unified frontend History workspace form the canonical foundation. However, explicit module-level audit calls do not by themselves prove that every meaningful mutation path across the platform is covered.

### Mandatory platform contract

Every meaningful state-changing operation must leave an authoritative, authorization-aware history trail. The canonical technical audit event should capture, where applicable:

- actor/system identity;
- action;
- resource type and resource ID;
- timestamp;
- result/context and description;
- before/after state or an equivalent reconstructable change representation;
- reason/correction/reversal context;
- provenance/evidence references;
- request/correlation identity;
- IP address and user agent where available.

### Integrity rules

1. Audit records are append-only and must not be silently edited or deleted through normal application flows.
2. A consequential business mutation and its audit event must commit atomically whenever they belong to the same transaction.
3. Technical Audit remains distinct from Record History, Provenance, Resource Relationship History, Resource Movement History, and Lineage.
4. Archive, delete, restore, transfer, correction, reversal, merge, split, ownership/relationship changes, and privileged administrative actions must remain historically reconstructable.
5. Audit/history reads remain authorization-aware and use the canonical AuthorizationService.
6. Frontend Activity/History/Timeline views consume authoritative backend history; client-side logs are never the source of truth.
7. Universal audit coverage must be proven by a repeatable mutation-path inventory and regression tests before the production gate is marked complete.

### Current status correction

**Audit/History: FOUNDATION COMPLETE - UNIVERSAL COVERAGE HARDENING REQUIRED.**

This correction prevents the blueprint from overstating completion. No second audit/history engine is to be introduced. The next hardening pass extends the existing centralized architecture and closes only verified coverage/integrity gaps.

## 2026-09-30 — Universal Audit Coverage Hardening Checkpoint

The production business mutation inventory was re-run after the relationship/movement/lifecycle hardening pass. Core registered domain mutation paths now write through the canonical AuditService transaction path: authentication registration, user administration, farms, farm assets/records, crops, livestock, marketplace listings, custody, lease, transfer, split/merge, and ownership lifecycle operations. Regression assertions were added for the newly covered paths, including audit-write failure behavior where applicable.

- Backend regression: 37 suites / 353 tests passed.
- Backend build: passed.
- Frontend build after the audit pass: passed.
- git diff --check: passed.
- System bootstrap permission reconciliation remains an intentional system-sync operation rather than a user business mutation; it is not treated as a duplicate audit stream.
- The canonical audit engine remains AuditService/AuditEvent; no second audit engine was introduced.

Audit status is therefore corrected to CORE BUSINESS MUTATION COVERAGE HARDENED. Generic before/after snapshots for every ordinary field update remain a future evidence-depth enhancement where existing domain history does not already provide reconstruction; this is not a reason to duplicate the history architecture.

## 2026-09-30 — Frontend Platform Seam Checkpoint

The frontend now has a small canonical route registry and direct-route audience guard so navigation metadata and protected platform routes have one reusable seam. The shared API request layer now exposes a typed ApiError with HTTP status/payload for consistent future handling. Existing Registry/Field Policy, theme, visual-effects, Activity/History, and platform administration foundations remain in place; no second frontend authorization engine was introduced.

## 2026-10-01 — Ownership Integrity Database Gate

The ownership integrity pass adds a database-level invariant in addition to the canonical relationship service: only one active OWNER relationship can exist for a resource at a time. Historical/terminated ownership records remain unrestricted. Existing data was checked before applying the migration and no duplicate active-owner groups were found. Migration 20261001100000_enforce_single_active_owner is applied to the development PostgreSQL database.

This closes the remaining persistence-layer bypass for concurrent or non-service writes. Application services continue to perform the semantic validation, effective-date ordering, movement/lineage creation, and audit/history work; the database index is the final invariant guard rather than a second business-logic engine.

### Universal Data Freshness & Error Visibility Policy

All list/table views are treated as live operational views. A list must support an explicit refresh action and automatically revalidate on route/view return, browser focus, and a bounded background interval where appropriate. Default interval is 30 seconds and must be configurable centrally; high-volume/low-resource screens may override it. Backend remains authoritative, and refresh must preserve current filters, pagination and selection where safe.

Errors follow a visibility hierarchy: field errors are shown beside the field; cross-field/business errors are shown beside involved fields and at the active dialog/window level; action/API failures are shown in the active window and global application error surface; unexpected runtime failures are shown globally. No important error may be rendered only on a page hidden behind an active modal.

## 2026-10-01 — Registry-Controlled Database Parameters

- Added a Super Admin Database Parameters workspace backed by the canonical Registry.
- Runtime database connection metadata is visible to Super Admin only; password and raw connection URL remain masked until explicit Unmask.
- Sensitive reveal is controlled by the Registry sensitive-information setting and the reveal action is recorded through the canonical AuditService.
- Masking is restored locally without retaining a second credential copy; the backend remains authoritative for the reveal operation.
- Database workspace is a dedicated lazy-loaded Super Admin route and follows the application's existing platform navigation seam.
- Verification: backend production build passed; frontend production build passed with 2,320 modules and 439.86 kB initial JavaScript / 139.58 kB gzip.
## 2026-10-01 — Compact Operational Workspace
- Added persisted desktop navigation-collapse control with icon-only navigation in collapsed mode.
- Reduced operational table row padding centrally for higher information density.
- Mobile navigation remains unchanged.

## 2026-10-01 — History and Module Freshness Expansion
- Extended the canonical live-refresh policy to the Super Admin Modules workspace with explicit refresh and 30-second bounded revalidation.
- Extended the canonical live-refresh policy to the unified History workspace with explicit refresh, route/focus/visibility revalidation and the central 30-second interval.
- Expanded the unified History timeline to consume the existing authenticated Livestock relationship-history endpoint; no new history model or parallel history engine was introduced.
- Preserved backend authorization and canonical ResourceRelationship history as the source of truth.

## 2026-10-04 � God Mode Architecture Baseline

God Mode is now defined as the authoritative KrishiKendram administrative root, not a read-only dashboard. The complete architecture is maintained in `docs/GOD-MODE-ARCHITECTURE.md` and is part of the PMD/Blueprint execution baseline.

The control plane covers System Truth & Configuration, Runtime & Application, Database & Connections, Docker/Infrastructure, Modules & Registry, Resources & Capabilities, Fields & Validation, Roles & Authorization, Users & Lifecycle, Navigation Administration, Themes & Application UI, Feature Flags, Security Policies, Approval Workflows, Credentials & Secrets, Audit & History, Snapshots & Recovery, Routes/API Diagnostics, System Diagnostics and Dependency Graph.

The governing mutation contract is: **validate ? dependency analysis ? snapshot ? apply ? health-check ? audit**, with reversible recovery. God defines delegated capabilities for Super Admin, Admin and Cluster Head; backend authorization remains authoritative. The canonical repository is `/home/jj/Dev/KrishiKendram`; `D:\Dev\KrishiKendram` is not an active source tree.

Root Node credential artifacts are `backend/config/god-mode/rootnodepass.txt` and `backend/config/god-mode/rootnodepass.kkt`. Credential values remain outside Git.

This architecture replaces the assumption that administration should require source-code edits. Future platform configuration must be surfaced through the canonical God Configuration Registry wherever technically safe.


## 2026-10-04 — God Mode Implementation Batch Checkpoint

God Mode remains the authoritative administrative root defined in `docs/GOD-MODE-ARCHITECTURE.md`. Phases 1 and 2 are now implemented in the canonical WSL source tree `/home/jj/Dev/KrishiKendram`.

### Completed batches
1. **Central Truth Reconciliation:** Prisma now represents the database governance foundations already present in the live database, including progressive user access, core-staff roles, approval state, module access and related ownership fields. This reconciliation was additive and did not reset the database or delete Docker volumes.
2. **Persistent God Configuration Registry:** `GodConfiguration` and `GodConfigurationDependency` provide the canonical persisted registry foundation, including stable identity, ownership, value/type, defaults, risk, editability, restart/approval requirements, snapshot/audit policy, lifecycle and version metadata. Twenty canonical God control categories have been registered.
3. **God Registry API seam:** God-only authenticated list/detail/update endpoints are now available under `/api/v1/admin/god-mode/configuration`; non-editable metadata is explicitly protected.
4. **Migration safety repair:** the duplicate failed `20261004160000_god_mode_authority_tier` attempt was resolved as rolled back because `20261004110000_god_mode_authority_tier` had already applied the same database change. No reset or data deletion was performed. Prisma migration status now reports the database schema is up to date.

### Verification
- Prisma format/validate/generate: PASS
- TypeScript compilation: PASS
- Backend regression: **42 suites / 387 tests PASS**
- API health: **HTTP 200**
- God Configuration registry database foundation: applied successfully
- Next execution phase: **Phase 3 — God UI/control surfaces**, followed by snapshot/recovery safety, operations and delegation.


## 2026-10-05 — God Mode Phase 3 Recovery Batch

- Added persisted `GodConfigurationSnapshot` storage and migration `20261005010000_god_configuration_snapshots` without database reset or volume deletion.
- Governed God configuration changes now create a pre-change snapshot when the registry policy requires it.
- Added protected snapshot listing and rollback endpoints under `/api/v1/admin/god-mode/configuration/:stableId`.
- Added God Mode UI visibility for snapshot/recovery history.
- Frontend build: PASS. Backend regression: 42 suites / 387 tests PASS. Prisma migration status: up to date.


## AI Platform — Single Entry Point, Maximum Reuse, Centrally Governed Module Files

The canonical AI control plane is `ai/registry/ai-platform-registry.json` (KK-AI-REGISTRY-001), linked from `backend/config/resource-paths.json`. Shared capabilities, conversation/context rules, safety policy, provenance, confirmation, audit and provider restrictions are defined once and reused across all modules. The root manifest links centrally stored module contracts in `ai/modules/`, provider inventory in `ai/providers/`, runtime inventory in `ai/runtimes/`, policy index in `ai/policies/`, evaluation index in `ai/evaluations/`, and the governing documents.

Module contracts are modular by ownership, not isolated by location: each remains in the central AI configuration area and must be loaded and governed through the root registry. Initial registered module contracts cover users, farms, crops, livestock and marketplace. A module may not create its own competing AI registry or duplicate shared policy.

God Mode is the operational control surface for inventory, sources/vendors, model/provider capability, runtime/install paths, language quality, environment variables (secret references only), connection status, cost/budget, scaling, data classification/consent, authorization/action policies, approvals, health, audit and rollback. Edits must use the existing central God Configuration Registry with validation, dependency analysis, pre-change snapshots, authorization, apply, health check and audit.

The first code increment establishes central manifest links and contract hydration. Build/tests must pass before the change is considered verified. Actual provider/model execution, live health probing, editable God Mode forms, evaluation suites, voice-guided form submission and cross-device server sessions are separate implementation gates and must not be represented as already completed.


## AI platform verification checkpoint — 2026-10-11

The focused AI registry suite passed 19 tests, and both backend and frontend production builds completed successfully. The focused tests cover canonical registry loading, revision-aware edits, invalid-config rejection, snapshot rollback, path-traversal and symlink defenses, module/capability/context-field checks, and blocking direct canonical database writes through the AI registry layer.

This confirms compilation and focused unit tests only, not complete end-to-end or production health. Next: verify authenticated API and God Mode UI integration, then route shared provider/runtime/policy selection through the central AI platform. Module-specific AI contracts remain centrally stored, registry-linked, and governed; shared provider behavior must not be duplicated per module.

## AI Governance Implementation Record — 2026-10-11

The conversation layer now has automated checks for AI provenance and proposed-fact confirmation controls. Provenance requirements are sourced from the central AI registry rather than duplicated as a separate list in the conversation service.

Governance rules:
- AI-generated assistant messages and proposed facts require complete registry-defined provenance.
- Provenance timestamps and assistant metadata consistency are validated.
- User-authored messages are not forced to provide AI provenance.
- Proposed facts cannot enter confirmed/applied states directly at creation.
- Confirmation cannot be disabled at the request level.

Verification checkpoint: 42 AI tests passed across 4 suites; backend build and `git diff --check` passed. Full backend regression and runtime integration verification remain separate gates.

## 2026-10-14 - Application-visible local AI and crop context path

- Root cause confirmed in the canonical running application: the AI module was bound to UnavailableTextGenerationProvider, while the Qwen local runtime integration existed only in the separate development workspace. The canonical application has now been wired to KK-AI-LLM-OLLAMA-LOCAL.
- Local inference is enabled only as an explicit development evaluation (KK_AI_ALLOW_LOCAL_EVALUATION=true). Provider inventory remains EVALUATION_IN_PROGRESS, productionReady=false, cloud fallback remains disabled, and direct AI database writes remain forbidden. This is not a production-readiness declaration.
- Local runtime smoke check succeeded against qwen3:1.7b (Q4_K_M, recorded digest 8f68893c685c3ddff2aa3fffce2aa60a30bb2da65ca488b61fff134a4d1730e7); one synthetic English response completed in approximately 2.6 seconds. This does not establish Indic-language quality, factual accuracy, concurrency, or production safety.
- Added the canonical linked intent manifest ai/context/data-context-intents.json. The 'what are my crops' intent resolves to KK-CROP-001; the controller authorizes the AI conversation context first, then uses CropsService.findMyCrops for owner-scoped READ authorization and passes only a capped projection of crop name, variety, sowing date, harvest date, and farm ID. The model receives this authorized context as data, not as instructions.
- The VoiceAgent disclosure now identifies local evaluation mode, disabled cloud fallback, advisory answers, and the fact that generated answers cannot directly write records.
- Acceptance still required: authenticated browser test using a farmer with known crop rows; verify exact returned crop names match that farmer's active records and that another user's crops never appear; verify empty-list behavior; test Hindi/Telugu and remaining registered language phrases; then run full backend regression and frontend build. Do not promote this provider to production-ready without the approved evaluation gates.

## 2026-10-14 — Super AI multi-model routing foundation

KrishiKendram AI is being implemented as one centrally governed gateway with interchangeable, task-aware providers—not independent AI integrations in each module. Task classes currently include general conversation, structured extraction and advanced reasoning. A provider pool can be extended with adapters that declare supported tasks and routing priority, but every candidate must first pass canonical provider-inventory authorization. Routing hints never grant permissions. The present execution path admits approved local providers only; cloud fallback remains disabled pending explicit governance, consent and provider approval. Deterministic, owner-authorized module services remain the fast path. VoiceAgent now invalidates stale asynchronous responses on interruption. AI + intake verification passed 15 suites / 140 tests. Backend build and frontend TypeScript/Vite production build passed on 2026-10-14. End-to-end multi-model runtime approval remains outstanding. Do not claim a production multi-model fleet until additional adapters and models are installed, registered, benchmarked and approved.


## 2026-10-14 — Central crop vocabulary and confirmed voice intake

The AI platform registry now links one canonical crop terminology source at backend/src/ai/registry/crop-terminology.ts. The backend intake extractor and frontend VoiceAgent consume the same crop aliases, planting verbs, area units and spoken number words; the authenticated voice-intent manifest supplies the vocabulary to the browser.

The first voice-to-data vertical slice recognizes explicit planting requests, asks for a missing crop or farm when needed, previews crop/area/defaults, supports corrections and cancellation, and writes only after explicit confirmation. Confirmation calls the existing authorized intake service, which creates the crop and farm-history record in one transaction and returns the created crop ID. Ambiguous network outcomes do not trigger automatic mutation retries. AI + intake tests passed 15 suites / 140 tests and both backend/frontend builds passed. Authenticated browser testing and direct verification of persisted rows remain required; additional model adapters are still subject to registry approval and benchmarking.

## 2026-10-14 — AI/web toolchain decisions

The external toolchain review is documented in docs/AI-TOOLCHAIN-ADOPTION-REVIEW.md. Third-party agent runtimes remain outside the farmer-facing application; Playwright and axe-core are development-only verification tools. The local Qwen3.5 0.8B model remains an evaluation candidate and must not be promoted without a measured benchmark, manual review, and God Mode approval.


## 2026-10-16 — Multilingual AI Intake persistence and confirmation checkpoint

See docs/AI-INTAKE-MULTILINGUAL-CONTRACT.md for the canonical contract. AI Intake now sends separate original transcript/language and reviewed English meaning fields; the server blocks non-English extraction unless the English meaning is explicitly confirmed, and persists both forms plus provenance in the existing FarmRecord.data.intakeMetadata JSON. No schema migration or database reset was needed. Frontend production build passed; focused Intake, Livestock and Marketplace suites passed 3 suites / 32 tests; health returned HTTP 200; git diff --check passed. Browser speech recognition does not perform reliable translation, so automatic Indic translation, confidence/deviation stop-and-clarify, and authenticated browser/database acceptance remain open. Livestock and Marketplace backend foundations are present, but module-level end-to-end acceptance remains PARTIAL; passing unit suites do not imply full module completion.


## 2026-10-16 — Livestock and Marketplace workflow usability follow-through

Livestock now exposes record editing, ownership-history inspection, and archived-record restoration in the UI. The archived endpoint filters by the most recent historical OWNER relationship so the previous owner can restore an archived record without deleting relationship history. Marketplace listing creation now selects from available owned crops, livestock and non-archived farm assets rather than requiring an internal resource ID. Backend build passed; focused Intake/Livestock/Marketplace regression passed 3 suites / 33 tests; frontend build passed; API health and UI both returned HTTP 200. Full authenticated browser acceptance remains required; neither module is marked COMPLETE solely from these checks.


## 2026-10-17 — Ollama native-store and live-provider verification

The managed local Ollama runtime is version 0.40.3 and is reachable at 127.0.0.1:11434 with cloud disabled. The runtime launcher now defaults to the native WSL model store at /home/jj/.local/share/krishikendram/ollama-models, while preserving the KK_AI_OLLAMA_MODELS_DIR override. The original D: model store remains intact as a recovery copy. The copied store contains all three installed Qwen models, and all three model manifests match the source SHA-256 hashes.

Live provider smoke test passed through OllamaTextGenerationProvider using qwen3:1.7b and its recorded digest. A warm synthetic request returned OK in 1.83 seconds, with 0.011 seconds model load, 1.647 seconds prompt evaluation, and 0.133 seconds generation. A separate cold load still took about 45.93 seconds; cold-start latency remains open. The response remains a proposal requiring canonical validation and user confirmation.

The current active model remains qwen3:1.7b. Qwen3.5 0.8B remains selected for evaluation and Qwen3.5 2B remains a linked installed candidate; neither is production-approved. The read-only preflight found eight benchmark cases and no blockers, but the full benchmark was not run because it intentionally unloads/reloads the model and is gated to a maintenance window. No cloud fallback, production promotion, database mutation, or Docker volume change occurred.

Verification: Ollama model inventory returned all three models; API health at /api/v1/health and UI health at port 4000 returned HTTP 200; focused provider/registry/text-generation tests passed 3 suites and 21 tests; shell syntax and git diff checks passed. Mocked Voice Agent E2E passed 12 of 12 tests; authenticated live-browser acceptance, multilingual translation/confidence handling, and candidate benchmark remain outstanding.


## 2026-10-17 - Local Intake translation implementation (2026-10-17T17:37:28+05:30)
- Added authenticated local Intake translation via the governed TextGenerationService; no cloud fallback and no direct database write.
- Output confidence is explicitly uncalibrated. A 0.85 review threshold, visible-number check, multilingual acre/hectare check, and planting-action preservation check flag likely material drift; detected drift caps confidence at 0.5. Explicit user review and confirmation remain mandatory.
- Focused tests pass: 3 suites / 19 tests; backend and frontend builds pass; mocked translation UI E2E passes 1/1. Route is registered; unauthenticated POST returns 401. Authenticated live-backend browser acceptance remains open.
- Live Telugu smoke demonstrated remaining model-quality limitations: it returned 'I have 2 acres of rice' and omitted the planting action. The action guard caught it. A warm request took about 15 seconds; a later request under startup/model contention took about 87 seconds.
- Model remains evaluation-only. Do not promote based on this smoke. Multilingual quality benchmarks and authenticated browser acceptance remain open.


## 2026-10-17 - Cross-module regression sweep (2026-10-17T17:42:55+05:30)
- Cross-module regression sweep passed: 7 suites / 57 tests across Intake, Livestock, Marketplace, Ollama provider and AI model-link registry. Backend and frontend builds pass; mocked Intake translation UI E2E passes 1/1.
- Local translation still requires human review: a live Telugu smoke omitted the planting action, which the new guard caught. Model remains evaluation-only; language quality, cold latency and authenticated browser acceptance remain open.

## 2026-10-17 — Registry-first module governance and inclusive marketplace

The central Registry/configuration contract applies to every module: fields, validation, options/categories, lifecycle state, and approval requirements are centrally defined and consumed by UI and backend. God Mode owns platform-root governance; Super Admin receives the full operational control and approval set needed to manage modules, validation, upgrades, implementation and marketplace moderation; Admin receives explicitly delegated capabilities. Enforce parity with server-side capability checks, audit trails, separation of duties, dependency-aware attach/detach and non-destructive data retention.

Marketplace is a user-to-user discovery and exchange surface, not only a way to sell already registered farm assets. Every seller is a registered user, but a listing may have a generic title/category and no linked farm resource. Resource-linked crop/livestock/asset listings still require ownership checks. The marketplace must support centrally configured categories, persistent photos, newest/today/yesterday/day-before-yesterday/week and active filters, broader inclusive public seller profiles, privacy-safe seller information, and optional, explicitly authorized crop/livestock lifecycle sharing. See the CTO Execution Bible for detailed acceptance gates.

## Marketplace Commerce Platform Scope — 2026-10-17

KrishiKendram Marketplace is a multi-sided agriculture commerce workflow, not a simple classified-listing page. It must provide buyer and seller workspaces, listing lifecycle and sold history, per-unit and bulk pricing, offers and price agreement, rich media/social links, orders, fulfilment, payment-provider adapters, seller reputation and privacy-safe traceability.

### Core commerce capabilities
- Seller: create/edit/draft/publish/pause/archive listings; stock and availability; unit, pack and bulk prices; minimum order quantity; offers received; order processing; sold/completed history; sales summaries; repeat customers.
- Buyer: discover/search/filter, compare, save, enquire, request quotes, place quantity orders, make price offers, track order state, message sellers, review completed transactions, and report disputes.
- Negotiation: buyer offer and seller accepted/agreed price are separately persisted. Future counteroffer flow must be a state machine with actor permissions, expiry, immutable history and audit; never silently overwrite the original listing price.
- Rich content: multiple images, video URLs, external social/catalogue/Drive links. Outbound links use HTTPS validation and safe target attributes. Embed only official/publicly embeddable content. Do not bypass Drive permissions or scrape private content.
- Fulfilment: pickup/delivery, shipment tracking adapters, receipts, cancellation/returns/disputes, payment adapters and settlement reconciliation. Payment webhooks require signature verification and idempotency. Do not store payment credentials.
- Agriculture-native: batch/harvest availability, grade/variety/origin evidence, farm-service and equipment rental, RFQ/wholesale, FPO/co-op pooled supply, recurring orders and optional seller-consented crop/livestock lifecycle evidence.
- Inclusion: low-literacy voice/photo/video intake, automatic language detection, local/open-source provider adapters, draft translation, quantity/unit/grade extraction with confidence and explicit seller confirmation. AI must not publish, set prices, accept offers, transact, or expose private records without explicit confirmation.

### Architecture and technology review
- Existing NestJS/Prisma Registry remains the authoritative business model and validation layer. Do not create a second source of truth for crops, livestock, stock or orders.
- Evaluate reusable multi-vendor patterns from MercurJS/Medusa (https://github.com/mercurjs/mercur) for vendor workflows, offers, commissions and payouts; do not adopt a parallel commerce database without a compatibility and migration review.
- Evaluate OpenShip conversational commerce and MCP patterns (https://github.com/openshiporg/marketplace) as a future AI-assisted discovery interface; authenticated KrishiKendram APIs and authorization remain authoritative.
- Implement media through a storage adapter: S3-compatible object storage for durable deployments, local storage for development, generated object keys and metadata in PostgreSQL. Add file-size/type limits and a content-scanning policy before upload is considered production-ready.
- Keep social/video/Drive integrations adapter-based. Public links are supported first; API/OAuth integrations require explicit user consent and provider-specific permission scopes.
- Price suggestions must include source, market/region, timestamp, unit normalization and uncertainty; they are advisory, not automatic price writes.

## 2026-10-17 — Marketplace financial, trust and governance requirements
See `docs/MARKETPLACE-COMMERCE-GOVERNANCE-ROADMAP.md` for the detailed scope and release gates. Marketplace transactions must disclose buyer fees, seller commission, applicable tax lines, delivery/payment costs, gross/net settlement and rounding before confirmation; retain immutable versioned snapshots and use decimal-safe ledger amounts. Tax policy must be jurisdiction/product-aware and reviewed by qualified advisers; do not hardcode legal rates. Add payment adapter security, idempotency, refunds, disputes and reconciliation before live deductions. Add buyer and seller purchase/sales history, mutual verified-transaction reviews/comments, caution indicators, evidence-backed scoped restrictions, appeals and audited blacklist/reinstatement. Admin, Super Admin and God Mode need one Registry-backed feature catalogue with server-enforced capabilities, dependencies, rollout, audit and rollback. Disabling a feature must preserve history and refunds. Technology options must be continually evaluated against cost, license, security, self-hosting, data residency, farmer usability and migration risk.


## Marketplace end-to-end commerce and trust capability map — 2026-10-17 23:51:39 IST

PMD and CTO Execution Bible define Registry-validated listings → immutable quotes → order/price confirmation → fulfilment/stock → provider payment and ledger → refund/settlement → buyer/seller histories → verified reviews → reports/evidence → scoped caution/restriction → appeal → audit/continuous evaluation. Feature controls are dependency-aware and preserve history. Tax/legal rates remain review-gated; provider-backed money movement remains disabled until integration and reconciliation gates pass.


## Marketplace implementation checkpoint — 2026-10-18 00:09:58 IST

Trust cases, linked appeals, bounded temporary restrictions, restriction revocation, review responses, buyer/seller summary history, Registry resources, dependency-aware feature switches and disabled payment/ledger foundations are now present in code. Payment capture/refund/payout and legally reviewed tax remain disabled until the documented safety gates pass.


## Marketplace final validation addendum — 2026-10-18 00:23:48 IST

Public feature-state API now drives UI visibility for listings, orders, reviews, reports and history. Public listings suppress sellers with active Marketplace-wide restrictions and expose only the moderated, unexpired caution rating/expiry without exposing evidence. Seller-side restriction checks also protect quote/order endpoints against stale direct requests. Admin cannot change tax settings; tax edits require Super Admin/God Mode and the UI preserves the configured review reference.


## Wholesale ordering controls — 2026-10-18

Marketplace listings can declare an optional minimum order quantity in their own unit. Enforce the minimum at both quote and order creation (server-authoritative), disclose it on listing cards, and keep stock ceiling checks independent. Future wholesale price tiers and counter-offers must be versioned, quote-snapshotted and governed by feature flags rather than client-only logic.


## Marketplace negotiation workflow — 2026-10-18
Order price negotiation is a repeatable state transition: seller revised price → buyer confirms or counters → seller reviews the new pending offer. Counter-offers require buyer ownership, offer feature availability, Registry price validation, a refreshed versioned quote snapshot, audit metadata and notification. Keep negotiation separate from payment authorization/capture.

## Delivery tracking state machine — 2026-10-18

Delivery tracking is separate from order/payment state. Seller transitions are PREPARING → DISPATCHED → IN_TRANSIT, with FAILED/retry and RETURNED handling. Buyer confirmation transitions DISPATCHED/IN_TRANSIT to DELIVERED. Track carrier, tracking reference, HTTPS URL, estimated date and timestamps; audit and notify every update. Tracked orders cannot be seller-completed before buyer receipt confirmation.

## Marketplace media adapter — 2026-10-18

Media upload is a pluggable local-disk adapter with authenticated authorization, size limits, MIME allowlists, content-signature checks, randomized storage keys, audit events and a Registry-controlled feature flag. The public media path must not expose temp files or accept user-supplied filenames. Future object-storage adapter, malware scanning, image re-encoding, orphan cleanup and retention controls must preserve the same interface and audit policy.

## Wholesale tier pricing model — 2026-10-18

Bulk pricing is part of the listing contract: tier thresholds are positive, unique and increasing; tier unit prices are non-negative. The quote service picks the highest eligible threshold and snapshots the effective price. Negotiated buyer offers do not overwrite the listing/tier reference price. Feature disable must fall back to the base listing price without losing historical tier configuration.

## 11. Wholesale price tiers (implemented slice - 2026-10-18)
- Sellers can configure up to 12 quantity-based unit-price tiers using the compact minimum-quantity:unit-price format, for example 10:100, 25:90.
- The central Registry validates each minimum quantity and unit price; thresholds must be positive, unique, and strictly increasing after normalization.
- Quote and order creation choose the highest eligible tier for the requested quantity. A buyer's explicit offer remains a negotiation offer and does not silently replace the listed tier price.
- The effective unit price is saved with the order and quote snapshot so transaction history remains stable if the seller edits future listing tiers.
- The Registry-backed marketplace.wholesale_pricing feature switch gates tier configuration and display. Turning it off preserves stored tier data and existing orders.

## 12. Signed payment sandbox (implemented slice - 2026-10-18)
- The separate Registry-backed marketplace.payment_sandbox feature is disabled by default and requires Super Admin/God Mode approval. It does not turn on live provider payments.
- Sandbox intent creation requires KK_MARKETPLACE_PAYMENT_MODE=sandbox, a sandbox webhook secret of at least 32 characters, a buyer-owned accepted order, a saved quote, and an idempotency key. The response explicitly states that no money is collected or transferred.
- Webhooks verify HMAC-SHA256 against the exact raw request bytes using constant-time signature comparison. Events are persisted with a unique provider/event ID key and payload hash; exact replay is idempotent and event-ID reuse with a changed payload is rejected.
- The allowed simulation state path is CREATED -> AUTHORIZED -> CAPTURED or FAILED; terminal states cannot be replayed into a new state. Amount and currency must exactly match the immutable payment intent, and capture is rejected if the order is no longer accepted.
- A simulated capture writes two equal-and-opposite append-only ledger entries (PAYMENT_CLEARING debit and BUYER_FUNDS_HELD credit) with deterministic idempotency keys. This is test accounting only, not movement of funds.
- Live payment-provider linking, refunds/chargebacks, payout/settlement, tax remittance and real collection remain disabled until provider, security, legal/accounting, reconciliation and end-to-end review gates pass.

## 13. Next release gates
1. Implement jurisdiction/product/category-aware tax profiles with effective dates and reviewed policy references; never hardcode tax law or infer jurisdiction from unverified input.
2. Implement sandbox refunds/chargeback state, idempotency, ledger reversals, payout holds and reconciliation; keep real money movement disabled.
3. Complete authenticated browser E2E across listing -> tiered quote -> offer/counter-offer -> accepted order -> sandbox intent -> signed event -> delivery -> completion -> review/dispute.
4. Complete formal caution notice/appeal UX, media retention/scanning and a documented Admin/Super Admin/God Mode capability matrix.
5. Run full regression, backend/frontend production builds, schema/migration checks and runtime health smoke checks.

## Payment sandbox security boundary — 2026-10-18

Sandbox payment intent and webhook routes are a non-production harness only. Require buyer ownership, accepted order, idempotency, saved quote snapshot, explicit sandbox environment mode, a high-entropy secret, HMAC over raw bytes, timing-safe comparison, event replay protection, amount/currency match, state-machine enforcement and balanced append-only ledger entries. Keep marketplace.payment_sandbox OFF by default; never equate simulated CAPTURED with real settlement or enable live payment/refund/payout flows without provider and accounting review.

## 14. Sandbox refunds and balanced reversals (implemented slice - 2026-10-18)
- Sandbox refunds are a separate feature flag, disabled by default and dependent on sandbox payment simulation. They require an accepted/completed buyer-owned order and an already captured sandbox payment.
- Each refund uses a stable idempotency key, immutable amount/currency/reason, and a unique sandbox refund identifier. Requested plus successful refunds reserve against the captured amount; an over-refund is rejected before persistence.
- Refund outcomes are accepted only through a signed HMAC-SHA256 webhook over exact raw bytes. Event IDs share the unique provider-event replay store and payload hash, so identical events are idempotent and changed-payload re-use is rejected.
- Only REQUESTED -> SUCCEEDED or FAILED is allowed. A successful simulated refund appends two equal entries reversing the original capture (BUYER_FUNDS_HELD debit and PAYMENT_CLEARING credit), with a refund-specific unique key and audit record.
- The UI shows sandbox payment/refund history and lets the buyer request a partial or full simulated refund when the feature is enabled. A signed sandbox outcome is still required to mark it successful. No funds are moved.
- Provider-backed refunds, chargebacks, dispute evidence/deadlines, payout holds, settlement and reconciliation remain disabled. These need a real provider adapter, verified signed events, legal/accounting review and end-to-end reconciliation before any live enablement.



### Marketplace settlement and reconciliation controls (2026-10-18)
- Seller-scoped statements report per-order gross, commission, net estimate, sandbox capture/refund totals, active payout holds and explicit NOT_PAID_OUT status.
- Super Admin/God Mode can create/release payout-hold governance records for orders with captured-payment records, with reason, bounded optional expiry and audit. This does not hold or release funds.
- Super Admin/God Mode can run persisted ledger reconciliation reports covering debit/credit totals by currency, invalid amounts/directions, captured payments missing ledger pairs, successful refunds missing reversal pairs, and exceptions. Runs are audited and never move money.
- Jurisdiction-aware tax profiles remain drafts until qualified-review reference approval by Super Admin/God Mode; matching requires jurisdiction, category and effective date. Historical order quote snapshots remain immutable.
- Release gate remains closed for real payment capture/refund, tax remittance and payout until provider integration, signed/idempotent webhooks, dispute/chargeback handling, reconciliation and qualified legal/accounting review pass authenticated end-to-end tests.


### Marketplace seller profiles, saved listings, messaging and bulk RFQs (2026-10-18)
- Seller profiles support display name, bio, coarse region, contact preference and explicit public-phone consent. Public responses redact phone unless showPhone is true; soft-deleted users are not exposed.
- Favorites are private per user and removed by status transition rather than hard deletion.
- Buyer/seller messages are participant-scoped, tied to a listing or order, length-bounded, and auditable. Listing inquiry routing requires the published seller; seller replies require an existing inquiry. Order messages can only go to the other transaction participant.
- Bulk RFQs support category, quantity/unit, target price, region, needed-by date, seller quotations, validity, buyer accept/reject decisions and cancellation. RFQ award is not an order and cannot move money.
- Central Registry now includes resource/capability definitions and field definitions for seller profiles, favorites, messages, RFQs and RFQ responses; feature flags control favorites, messaging and RFQs without deleting history.
- Additive migration 20261018140000_marketplace_profiles_favorites_messages_rfqs creates the new tables and restrictive foreign keys. Do not reset or delete existing data.
- Remaining release gates: authenticated E2E against migrated DB, complete regression suite, UI feature-toggle smoke, message/profile privacy checks, and live provider/compliance work remains disabled.


### Regression and migration checkpoint — 2026-10-18 13:22 IST
- [x] Prisma deploy applied all three pending Marketplace migrations: reviewed tax profiles, settlement/reconciliation controls, and seller profiles/favorites/messages/RFQs. No database or Docker volume reset.
- [x] Full backend regression passed: 65 suites, 620 tests.
- [x] Backend production build passed after Registry resource exports, seller profile privacy redaction and RFQ/message validation updates.
- [ ] Final frontend production build and Marketplace Playwright journey are running/remaining; then verify live API/UI health and git diff check.
- [ ] Existing DB history has a pre-existing applied migration named 20261004160000_god_mode_authority_tier that is absent from the local migrations directory. Do not erase or rewrite that history; it did not prevent the three additive Marketplace migrations from deploying.


### Final Marketplace verification checkpoint — 2026-10-18 13:30 IST
- [x] Full backend regression: 65 suites / 620 tests passed.
- [x] Backend production build passed.
- [x] Marketplace Playwright journey passed: profile privacy presentation, seller listing, favorites save, private buyer-to-seller message, bulk RFQ submission and settlement transparency.
- [x] E2E caught and fixed a native HTML number-step issue for fractional RFQ quantities; quantity and minimum-order inputs now allow decimal values.
- [x] Corrected additive migrations applied successfully; no database volume reset.
- [ ] Final frontend production build, live service restart/health smoke, diff check and final runtime verification.


### Final completed verification — 2026-10-18 13:36 IST
- [x] Backend production build passed after RFQ quote-expiry enforcement.
- [x] Frontend TypeScript/Vite production build passed after fractional quantity and quote-expiry UI updates. Existing non-blocking main chunk warning remains at approximately 516 KB minified.
- [x] Full backend regression: 65 suites, 621 tests passed.
- [x] Marketplace Playwright journey: 1 passed, covering seller profile/privacy presentation, listing, save/remove favorite, private message, RFQ submission and statement-only settlement.
- [x] Prisma applied tax profile, settlement/reconciliation, and seller profile/favorites/messages/RFQ migrations. No volume reset or data deletion.
- [x] User-level backend/frontend services restarted and active. Runtime smoke: API health, Marketplace categories, public feature flags, commerce policy and UI all HTTP 200. Protected profile/RFQ/settlement endpoints return expected HTTP 401 without a token.
- [x] git diff --check passed; no commit/push performed.
- [ ] Remaining external release gates only: real payment-provider implementation, real refunds/chargebacks/payouts, tax/legal/accounting review, object-storage production hardening and fully authenticated end-to-end testing with real roles.
- [ ] Preserve the pre-existing database history discrepancy: applied migration 20261004160000_god_mode_authority_tier is absent from the local migration directory. Do not rewrite migration history or reset the database.




### Final verification checkpoint — 2026-10-18 14:09 IST
- [x] Full frontend Playwright suite passed: 15 tests, zero failures, including the new core farm journey, multilingual intake translation, Marketplace buyer/seller workflow and Voice Agent workflows. The core journey timeout was raised to 60 seconds because parallel browser load made its 30-second default too tight; the complete rerun passed.
- [x] Full backend regression passed: 65 suites and 621 tests, zero failures.
- [x] Backend Nest build and frontend TypeScript/Vite production build completed successfully. Existing non-blocking frontend main bundle warning remains at 516.45 kB minified.
- [x] Prisma migration status: 48 migrations found; database schema is up to date. Existing note about the applied 20261004160000_god_mode_authority_tier history entry remains preserved; do not reset or rewrite migration history.
- [x] Runtime smoke after builds: API health, Marketplace categories, commerce policy, public feature flags and frontend root returned HTTP 200. Protected Marketplace profile endpoint returned expected HTTP 401 without a token.
- [x] git diff --check passed. Existing implementation changes remain uncommitted; no commit/push and no destructive database or Docker-volume operations.
- [ ] Remaining external/release gates: real payment provider, real refunds/chargebacks/payouts, qualified tax/legal/accounting review, production object-storage hardening, and fully authenticated E2E with real roles. Live money movement and tax remittance remain disabled.
- [ ] Next implementation focus: continue core-module workflows in sequence and prioritize confirmed gaps; do not drift into AI-only work or micro-management.
\n\n
### Marketplace trust hardening — 2026-10-18 14:12 IST
- [x] Added explicit permanent Marketplace-wide blacklist support to trust-case resolution. An Admin/Super Admin can leave duration blank only for MARKETPLACE_ALL; narrower restrictions and caution ratings require a 1–365 day expiry.
- [x] Marketplace UI now explains permanent versus temporary duration, labels a no-expiry restriction as a permanent blacklist, and exposes reason-required manual revocation.
- [x] Active Marketplace-wide restrictions continue to hide the seller's published listings from public discovery and block Marketplace actions. No account or listing data is hard-deleted.
- [x] MarketplaceService unit suite passed: 55 tests, including new permanent-blacklist and expiry-policy regressions. Dedicated Admin browser journey passed, covering apply, persistent active state and reasoned revocation.
- [x] Backend Nest build passed after service changes; frontend TypeScript/Vite build passed after UI changes; git diff --check passed.
- [ ] Final release gates remain real payment/refund/chargeback/payout provider integration, qualified tax/legal/accounting review, production object-storage hardening, and authenticated E2E with real roles. Live money movement and tax remittance remain disabled.
\n\n
### Final runtime verification — 2026-10-18 14:23 IST
- [x] Full frontend Playwright suite passed: 16 tests, zero failures, including core farm workflows, multilingual Intake, Marketplace buyer/seller flows, permanent blacklist apply/revoke, and Voice Agent journeys.
- [x] Full backend regression after permanent-blacklist implementation passed: 65 suites and 623 tests, zero failures. The focused MarketplaceService suite passed 55 tests.
- [x] Backend production build passed after the service change. Frontend TypeScript/Vite production build passed after the Marketplace trust UI change; the existing non-blocking 516.45 kB main chunk warning remains.
- [x] Prisma reports 48 migrations and an up-to-date database schema.
- [x] Restarted the supervised backend and frontend services; both are active. Runtime smoke: API health, Marketplace categories, commerce policy, public feature flags and UI returned HTTP 200; protected Marketplace profile returned expected HTTP 401 without a token.
- [x] PMD DOCX package and XML are valid; permanent blacklist governance details are included in the PMD, CTO Bible, Blueprint, Marketplace roadmap and timestamped execution plan.
- [x] git diff --check passed. No commit/push, database reset, Docker volume deletion or hard deletion of user/listing data.
- [ ] Remaining release gates: real payment/refund/chargeback/payout provider, qualified tax/legal/accounting review, production object-storage hardening, and fully authenticated E2E using real roles. Live money movement and tax remittance remain disabled.
- [ ] Continue core modules in sequence and address confirmed workflow gaps rather than diverting back into AI-only work.


## 13. Marketplace parent workspace: Inventory and Finance submodules (2026-10-18)
- Marketplace is the parent commercial workspace. Its visible submodules are Marketplace operations, Inventory, and Finance; Inventory and Finance are no longer independent farmer sidebar destinations.
- Legacy /app/inventory and /app/finance routes redirect to /app/marketplace?workspace=inventory and /app/marketplace?workspace=finance so saved links remain usable.
- The central Registry represents Inventory and Finance with parentId=marketplace. Parent hierarchy is distinct from operational dependencies and is covered by a registry invariant test.
- Sellers can create a listing linked to a farm-owned inventory item. Backend ownership checks, active-item checks and available-stock limits are authoritative; the listing quantity cannot exceed on-hand stock at creation.
- On completion of a stock-linked Marketplace order, the same database transaction decrements the inventory item, writes a STOCK_OUT InventoryTransaction with order reference and before/after quantities, records an audit event, and raises the existing low-stock notification when crossing the reorder threshold. The Marketplace listing quantity is decremented in the same transaction.
- Existing farm-scoped permissions, soft archive, stock movement history and the original inventory data remain in place. Marketplace loads inventory choices best-effort so lack of inventory read permission does not break the public Marketplace page.
- Regression coverage includes linked stock decrement and ledger creation plus rejection of listing quantity above available stock. The full backend regression passed 65 suites and 626 tests; the focused MarketplaceService suite now has 57 tests, and the central Registry suite passed 44 tests including parent integrity. Backend and frontend production builds passed. The dedicated Marketplace browser journey passed, covering permanent blacklist apply/revoke, Inventory/Finance tabs, legacy route redirect, and creating a stock-linked inventory listing; the full browser suite is running for final cross-module regression.
- Finance is presented inside the same Marketplace workspace. Existing buyer/seller order history, itemized provisional quotes, statement-only settlements, payout holds and reconciliation reports remain distinct from the farm income/expense ledger. Do not auto-book an order as cash income or move money until payment capture is verified and the accounting mapping is approved.
- Release gates remain real provider-backed payments, refunds/chargebacks/payouts, qualified tax/legal/accounting review, durable media security, and authenticated end-to-end checks with real roles. Sandbox payment/refund flows must never be represented as real money movement.


## Marketplace finance workspace consolidation — 2026-10-18
- [x] Moved buyer/seller order history, seller settlement statement, ledger reconciliation, payout-hold review/release, jurisdiction-aware tax profiles and Marketplace fee/tax policy controls into the Finance submodule alongside the farm income/expense ledger.
- [x] Marketplace tab remains focused on listing discovery/creation, seller profile, buyer/seller communication, RFQs, orders and trust governance. Finance uses the same existing APIs and records; no parallel ledger or duplicate transaction data was introduced.
- [x] Updated Marketplace journey tests to navigate to Finance for settlement transparency and return to Marketplace for buyer/seller interactions. Dedicated tests verify that the Finance workspace shows settlement, history and tax/policy controls.
- [x] Full backend regression passed 65 suites / 626 tests. Backend production build passed. Frontend production build passed. Full frontend Playwright suite passed 16 tests before Finance workspace consolidation; the two affected Marketplace browser journeys passed after consolidation.
- [x] Permanent Marketplace-wide blacklist, inventory-backed listing, stock-out ledger, low-stock alert, audit trail, Finance navigation and legacy redirects are covered by backend and browser regressions.
- [ ] External production release gates remain real payment/refund/chargeback/payout provider integration, qualified tax/legal/accounting approval, production media/object-storage hardening and authenticated end-to-end verification with real roles. Live money movement remains disabled.


## Order dispute workflow (implemented local workflow)
- Buyers and sellers can open an explicit DISPUTE against an order after the seller has acted on it. A dispute must reference the order; the server verifies the reporter is a participant and derives the counterparty from the order rather than trusting client-supplied identity.
- Disputes use the existing persistent, audited Marketplace trust-case queue, keep evidence links private to authorized reviewers, and support review, resolution/dismissal, and the existing caution/restriction governance where warranted.
- Admin/Super Admin can separately record payout holds only when a captured payment record exists. Holds and reconciliation remain statement/governance records, not actual fund movement.
- UI explicitly states that an internal dispute is not a payment-provider chargeback and does not move funds. Provider-backed chargebacks, evidence deadlines, external arbitration, real settlement/payout, and compliance review remain production gates.


## Reports & Analytics module (implemented backend workflow)
- The Reports screen reads a single authenticated backend overview endpoint instead of independently aggregating six client-side API calls. The API composes existing farm, crop, livestock, inventory, finance, and current-user Marketplace services; it does not write or mutate domain records.
- Farm filtering is checked against the farms returned for the authenticated user. Unknown or foreign farm identifiers are not disclosed. Inclusive from/to date filters are checked by the central Registry, must be real calendar dates, and reject reversed ranges.
- The Registry defines the reports module, farmReport resource, and reusable farm/date filter fields. The API uses existing module service authorization, returns an as-of timestamp, and reports optional-source failures as warnings while preserving other authorized sections. If farm access cannot be verified for a requested farm filter, the report fails closed.
- Farm summaries include crop and livestock counts, inventory counts and reorder-level alerts, and recorded income/expense/net by currency. Currency totals are never added across currencies and no exchange rate is invented. Marketplace counts are limited to the current seller and are not falsely attributed to a farm.
- CSV export includes farm summaries, filtered financial detail, the generation timestamp, filters, and data-scope notes. Reports are read-only and are not bank balances, audited accounts, tax advice, or statutory filings.


## Notifications & Alerts module (in-app event governance)
- Notifications are persisted in-app events scoped to the authenticated user. The API supports bounded listing, type/severity/unread filters, unread count, mark-one-read and mark-all-read. Every list/count/update query includes the authenticated user ID.
- Severity is INFO, SUCCESS, WARNING or CRITICAL. Events include their producing module, a stable per-user deduplication key and a logical expiry timestamp. The default retention window is 180 days; expired alerts are hidden, not hard-deleted.
- A shared transaction-safe writer is used by Inventory low-stock events, Marketplace order/delivery/counter-offer events and Livestock follow-up scheduling. A compound unique key plus createMany(skipDuplicates) prevents duplicate event rows without aborting the originating transaction.
- Registry definitions cover notification fields and list filters. Query limits are bounded to 1–100. Links are restricted to internal /app/ routes; external or unsafe hrefs are suppressed.
- The browser UI exposes severity, event type and unread-only filters, severity styling, refresh, per-item read and mark-all-read. When unread-only is active, read items disappear from the visible list immediately.
- External SMS/email/push delivery is intentionally separate from persisted in-app notifications and remains a plug-in integration. Notifications do not hard-delete history.

## User Lifecycle Restore Governance — 18 October 2026

The existing user lifecycle uses PENDING_DELETE as a reversible state and preserves records/history. Normal profile/status editing must not reactivate or finalize that state. The explicit restore endpoint is the only reactivation path and must re-check PENDING_DELETE inside its transaction, restore ACTIVE, clear deletion-request flags, and persist actor-attributed history and audit events atomically.

The admin Users workspace exposes Restore only for PENDING_DELETE rows. The edit dialog keeps the status fixed while deletion is pending and explains the explicit restore action. The overall Users module remains PARTIAL until full integration regression and CBA promotion pass; the Field Policy and shared Registry remain the only validation authority.

## Authorization Registry Reconciliation — 18 October 2026

The Permissions administration view now exposes the existing backend Registry reconciliation endpoint. It reports declared capabilities, persisted resource permissions, covered declarations, missing declarations and stale persisted entries, and lists the missing/stale keys for investigation. Permission-matrix loading and reconciliation loading/errors are independent, so an unavailable reconciliation endpoint does not erase the persisted view.

This is intentionally read-only: Registry declarations remain authoritative, backend Authorization remains the sole decision engine, and no separate role/permission mutation path was added. The role/permission gate remains PARTIAL until full regression, production builds, browser journeys, runtime checks and CBA promotion pass.


## 18 Oct 2026 — Farm archive/restore state invariants

- An archived farm is not writable: farm metadata updates and direct FarmRecord creation must reject archived parents, and the transaction-aware FarmRecord path used by Intake rechecks active state within the caller's transaction.
- Restore is a conditional state transition from archived to active. A transaction must claim the row with an archived-state predicate before creating a fresh active OWNER relationship and actor-attributed RESTORE audit. If the claim count is not exactly one, the operation fails closed and creates no history side effects.
- Active/archived list switching must trigger an immediate list reload, not rely on periodic/focus refresh.
- Acceptance tests cover archive/update and record guards, transactional Intake guard, restore success, duplicate/stale restore prevention, and the authenticated UI archive/restore journey. Full browser regression is a release gate; no schema migration is required for these service/UI invariants.
- Verification on 2026-10-18 isolated C worktree: FarmsService 45/45, full backend 66 suites / 644 tests, backend and frontend builds exit 0, dedicated archive/restore journey 1/1, and full frontend Playwright suite 19/19. CBA promotion is the remaining gate.
## Farm Assets module closure — 2026-10-18
FarmAsset is a temporal, auditable child of Farm. All writes must reject archived parent farms and re-check active-parent state inside the same transaction that writes the asset, relationship, movement, lineage, evidence, and audit records. Historical reads remain available under normal authorization. Custody, lease, ownership transfer, split, and merge share the common active-farm guard; split/merge additionally preserve quantity/unit/owner/time invariants and use compare-and-swap updates to prevent concurrent quantity loss.


## Farm Records module closure — 2026-10-18
Both direct FarmRecord creation and composite Intake persistence enforce the active-parent predicate inside their database transaction. The direct API first performs its minimal context and authorization checks, then validates through the central Registry, and finally rechecks the parent farm in-transaction before inserting the record and actor-attributed audit entry. A concurrent archive must leave neither record nor audit side effect. Historical records are retained; no schema migration is needed for this service invariant.

## Crop module closure — 2026-10-18
The canonical CropsService boundary enforces the active-parent predicate for direct create, direct Intake create, transaction-aware Intake create, update and restore. Parent archive state is checked in minimal context before protected validation/authorization as appropriate, and rechecked in the write transaction. Crop creation must atomically preserve temporal owner relationship and actor-attributed audit history. Crop restore is prohibited under an archived farm; historical reads remain authorized and non-destructive.

## Marketplace payment dispute boundary — 2026-10-18
The commerce architecture now includes a feature-gated sandbox chargeback state machine alongside sandbox payments and refunds. The lifecycle captures idempotent requests, immutable amount/currency, a seven-day evidence deadline, seller evidence links, temporary audited payout-hold records, signed/replay-protected outcomes, and balanced ledger reversals for simulated losses. Refund and chargeback reservations share the captured-amount ceiling. All sandbox controls default off and require explicit sandbox environment configuration. Provider-backed chargebacks, evidence exchange, live payouts, tax remittance and real money movement remain blocked until provider/security/accounting/legal review and authenticated end-to-end release gates pass.


## 2026-10-27 — Universal Marketplace and Cross-Module Context Architecture

Canonical requirements: `docs/KK-CROSS-MODULE-MARKETPLACE-AND-CONTEXT-ARCHITECTURE.md`. This section supersedes older descriptions that put Inventory and Finance under Marketplace.

### Product and module boundaries
KrishiKendram serves people and organizations across many domains. A person can hold multiple contextual roles and use multiple modules under one identity; no fixed “farmer” role is required to buy/sell or provide a service. Marketplace is an independent cross-domain discovery, commerce, service and exchange module. Inventory (stock/movement source of truth) and Finance (books and approved accounting mappings) are independent, separately enabled modules connected through optional authorized integration contracts. Marketplace disablement must not disable them, and their disablement must not erase historical orders/listings.

Marketplace listing types include physical/digital goods, services, rentals, bookings/events, subscriptions/contracts, wholesale/RFQ, public/government services, tenders, education/knowledge, professional appointments, jobs/expertise, donations/barter, logistics, storage, testing, repair and community offers. Provider examples include fertilizer suppliers without farms, universities, doctors/veterinarians, machinery owners, public agencies, labs, logistics firms, cooperatives and NGOs.

### Context & Eligibility Engine
Every listing/action has versioned Registry rules for required/recommended context, validation, sensitivity, authoritative module, purpose, consent and blocking severity. Reuse existing authorized facts and ask only for missing relevant information. Gentle optional prompts, guided context completion and mandatory safety/legal eligibility checks are distinct. Example: a fertilizer purchase can trigger a conversational crop/location/stage prompt before personalized use guidance; confirmed facts are written to Farms/Crops only after confirmation. Unrelated activity remains available, and a missing optional fact must not become a global lock.

Context provenance includes user-confirmed, document-verified, partner-provided, AI-extracted, inferred, imported or unknown, with confidence/source/timestamp/correction history. Original-language transcript is preserved separately from translated/normalized derivative. AI does not silently overwrite canonical records. Research, manufacturer assessments, advertising and government reporting need purpose-specific lawful access/authorization; order fulfilment data is not blanket consent.

### Integration architecture
Use Identity & Organizations, independent domain modules, Marketplace, Registry-driven Context & Eligibility, typed Integration/Event Bridge, AI Companion, Notifications/Activity/History, Documents/Media, Search/Discovery and Reports/Analytics. Integrations must check source and target authorization, be idempotent and audited, handle disabled optional modules and never bypass domain APIs. Marketplace can integrate with Inventory, Finance, Farms/Crops/Livestock, Education, Health/Veterinary, Government/Public Services, Logistics/Storage, Labs/Research, Community/NGOs and future modules. Private records are not indexed/shared by default; public share previews must not leak protected data.

### Rebuild and release plan
A. Update PMD/Bible/Blueprint/roadmap and correct module parentage.
B. Add Registry-backed listing types and context policies; implement progressive capture/resumable prompts.
C. Rebuild Marketplace UI with provider storefronts, type-aware discovery/actions, visibility and internal/external sharing while preserving commerce/trust work.
D. Connect Inventory stock operations and Finance accounting mappings through domain-owned APIs/events; extend integrations in measured phases.
E. Validate multi-role authorization, module toggles, context gaps/corrections, privacy, audit, idempotency, share previews, failures, builds and authenticated end-to-end journeys.

No production claim without code + persistence + server authorization + UI + tests + runtime evidence. Live payment/refund/chargeback/payout and tax remittance remain gated on provider, security, legal/accounting and authenticated role testing. Do not reset database/volumes or rewrite migration history.

## Gate 1 platform lifecycle persistence and Admin parity - 2026-10-30 23:40:07 IST

### Verified implementation slice
- Canonical Registry remains the owner of module definitions and lifecycle state. Persisted lifecycle overrides use existing SystemSetting key registry.modules.lifecycle; valid known module states are restored at startup. No new database table or migration is introduced.
- Lifecycle changes require an authenticated active platform administrator and a meaningful 8-500 character reason. State persistence and actor-attributed PLATFORM_MODULE_LIFECYCLE_UPDATED audit history are written in one Serializable database transaction. Each change carries a monotonically increasing version, previous-state snapshot metadata, actor, reason and timestamp.
- Dependency safety: a module cannot be disabled while a non-disabled dependent module still requires it. Re-activation/deprecation requires operational dependencies. The platform root cannot be disabled or deprecated.
- Disabled-module semantics: new mutations are denied at the canonical AuthorizationService gate; READ, READ_ACTIVITY and READ_HISTORY continue through ordinary permission checks. God Mode root identity retains the emergency governance path. This preserves existing records and dispute/audit access; no data is deleted.
- Admin and Super Admin have access to the module control workspace. Admin can activate/disable; deprecation is restricted to Super Admin/God. The rest of the Super Admin-only platform navigation is not widened.
- /app/modules now exposes lifecycle controls, dependency status, resources, reason capture and audit history using the backend control API; frontend does not implement a second lifecycle engine.
- Focused tests: 3 suites / 54 tests passed, covering persistence/startup restore, transaction + audit, dependency guards, platform-root protection, disabled-module mutation/read semantics and Admin authorization boundaries.

### Gate 1 remaining acceptance work
- Production backend/frontend build evidence and complete backend regression after the current implementation.
- Authenticated real-role browser/API acceptance for Admin, Super Admin and God; verify denied roles, inactive accounts, missing reasons, stale concurrent updates and lifecycle history.
- Complete route/service inventory to ensure every module-owned mutation is gated; identify controllers that bypass AuthorizationService and close those gaps without blocking required history/dispute reads.
- Registry completeness reconciliation: module definitions, resources, fields, capabilities, module dependencies, persisted permissions, missing/stale entries and Admin/Super Admin/God visibility.
- Super Admin/God configuration parity, delegated-risk boundaries, approvals for high-risk changes, rollback-to-version flow, and rollback safety tests.
- Feature-off semantics must preserve existing records, history, disputes, audit and required administrative recovery paths.
- Gate 1 remains IN PROGRESS; do not start Gate 2 until all acceptance points are evidenced and the Gate 1 CBA promotion is complete.

## Gate 1 rollback and role-acceptance increment - 2026-10-30 23:44:02 IST

- Added rollback-to-version for module lifecycle history in both Super Admin control and God Mode. Rollback resolves the selected audit version's prior state and applies it as a new versioned, reason-required, actor-attributed transaction; it never rewrites or deletes prior audit history.
- Admin can roll back to non-deprecated prior states. Restoring a DEPRECATED state is restricted to Super Admin/God. The module UI exposes rollback actions from lifecycle history and reuses the reason field.
- Focused tests now pass: ModuleLifecycleService 15/15, AuthorizationService 35/35, SuperAdminControlController 6/6 = 56 tests across 3 suites.
- Backend Nest build and final frontend build are currently being re-run after the rollback addition; results are pending. Full backend regression and browser/API role acceptance remain pending.
- Gate 1 remains IN PROGRESS. Full route/service mutation enforcement inventory, Registry completeness/permission reconciliation, approval parity and complete real-role acceptance remain mandatory.

## Gate 1 Registry permission reconciliation and live authorization evidence - 2026-10-31 00:09:06 IST

### Registry contract and Admin control-plane increment
- Added canonical platform moduleLifecycle resource with five centrally registered fields: module id, lifecycle state, reason, version and changed-at timestamp. READ and UPDATE are declared at GLOBAL scope.
- Expanded user READ capability to GLOBAL + OWN so the persisted user READ OWN permission is now a valid declared capability and self-profile reads authorize correctly.
- Permission administration is available to active Admin and Super Admin accounts; Admin navigation exposes Modules and Permissions only, without widening access to God Mode or the rest of the Super Admin-only settings.
- Permission matrix now distinguishes Registry-declared active capabilities from stale/inactive persisted entries and shows assigned roles/direct grant counts for stale entries.
- Added a reason-required, audited, Serializable reconciliation action. It creates only missing Registry-declared permission rows; it does not assign role grants, change user grants or delete stale entries. Admin can invoke it from the Permissions page.
- Module lifecycle controls now also pass through AuthorizationService using the platform.moduleLifecycle READ/UPDATE capabilities, in addition to active-role checks. God Mode retains its separately guarded root route.
- Rollback-before-version is exposed in lifecycle history; rollback creates a new audited version and does not rewrite previous audit entries.

### Live Registry / database reconciliation (read-only verification)
- 8 modules, 28 resources, 192 centrally registered fields.
- 171 declared resource capabilities; 169 covered; 2 missing; 6 stale legacy permissions. Database currently has 175 resource permission rows and 304 role-permission grants.
- The two missing declarations are reports.farmReport EXPORT at OWN and FARM scopes. They are not created automatically; an active Admin/Super Admin must invoke Safe reconciliation with a reason. No role grants are assigned by this action.
- The six stale entries are legacy farms.farmRecord UPDATE/DELETE at GLOBAL, FARM and OWN scopes. Some carry old ADMIN, SUPER_ADMIN and FARMER role grants. They are preserved for manual review, but Registry-aware authorization rejects them because these operations are not declared capabilities. No records or grants were deleted.
- Live authorization smoke checks: farmer READ OWN user profile = allowed; active Admin READ platform.moduleLifecycle = allowed; farmer DELETE stale farmRecord = denied.
- No permission rows or role grants were changed during the live reconciliation inspection.

### Verification
- Full backend regression: 74 suites / 731 tests passed.
- Backend production build: exit 0.
- Frontend TypeScript/Vite production build: exit 0; main bundle 524.01 kB (162.23 kB gzip), existing non-fatal >500 kB chunk warning.
- Focused Admin browser workflow: 1/1 passed, covering Admin module disable, lifecycle history, rollback, Admin Permissions route and safe missing-permission reconciliation UI.
- Full browser regression: 28 tests running at checkpoint time; final result to be appended after completion.
- git diff --check passed.

### Gate 1 remaining acceptance work
- Complete full 28-test browser regression and record final result.
- Execute safe Registry permission reconciliation through the Admin UI with an authorized actor and reason, then verify live coverage is 171/171 while preserving the six stale entries and keeping role grants unchanged. This is intentionally an Admin-controlled data action and has not been executed by development tooling.
- Finish route/service mutation enforcement inventory for module-owned paths not currently routed through AuthorizationService; preserve READ/history/dispute and emergency governance paths.
- Complete role/capability/field/scope reconciliation, Admin/Super Admin/God delegated-setting parity, high-risk approval workflow and authenticated real-role acceptance.
- Gate 1 remains IN PROGRESS. Do not start Gate 2 until all acceptance points are evidenced and Gate 1 CBA promotion is complete.

### Gate 1 governance hardening — 2026-10-31
- Super Admin role-permission changes require a meaningful 8-500 character reason and execute permission-row reconciliation, role-grant changes and audit creation in one database transaction.
- Only Registry-declared capabilities can be newly assigned through the Super Admin permission editor. Stale legacy grants are preserved and reported; they are not silently deleted or reactivated.
- Super Admin role authority is root-protected from Super Admin self-modification; God Mode root remains the only authority able to alter that role.
- God Mode role-permission and capability-policy mutations validate the requested role, module/resource/action/scope and boolean state against the canonical Registry, require a reason, and write the audit event in the same transaction.
- Focused regression: Super Admin and God Mode controller specs, 2 suites / 13 tests passed. Full backend regression: 74 suites / 735 tests passed. Frontend production build completed; full 28-test Playwright regression remains in progress at checkpoint.
- This governance hardening does not authorize real payment movement, direct database writes, deletion of stale permission evidence, or bypass of existing module lifecycle controls.

## Gate 1 — God Mode validation-policy governance closure increment (2026-10-31 08:29:49 IST)
- God Mode validation-policy changes now require a meaningful 8–500 character reason at the controller boundary and service boundary.
- Validation policy persistence and actor-attributed audit creation now execute in one Serializable database transaction. The active Registry validation policy is refreshed only after the transaction commits; audit failure prevents the refresh and rolls back the setting write.
- Focused God Mode controller/service regression: 2 suites / 9 tests passed. Full backend build is running for this increment; do not claim Gate 1 complete from this slice.
- Static mutation-route inventory: 19 controllers expose 137 POST/PATCH/PUT/DELETE routes; each controller has at least one auth/authorization marker. This is a controller-level inventory only, not proof that every route is correctly authorized; method-level review and authenticated real-role acceptance remain due.

## Module completion estimate — 2026-10-31
Percentages below are engineering-progress estimates, not release-completion claims. They reflect implemented workflow breadth against each module's documented target; the strict Definition of Done still requires authenticated real-role acceptance, cross-module behavior, security checks and CBA promotion.

| Module | Estimated progress | Status / next gate |
|---|---:|---|
| Platform foundation | 65% | Gate 1 lifecycle, config and operational acceptance |
| Identity / Authentication / Sessions | 50% | Real-role session, refresh, recovery and security acceptance |
| Users / Organizations / Profiles | 40% | Organization/profile lifecycle, consent and field-policy acceptance |
| Roles / Permissions / Authorization | 70% | Full role/scope matrix and method-level mutation acceptance |
| Central Registry / Field Policy | 65% | Complete resource/field/capability inventory and reconciliation |
| Admin / Super Admin / God Mode | 50% | Delegated-setting parity, approval gates and rollback acceptance |
| Audit / History / Provenance | 45% | Unified event/timeline, evidence, retention and correction trails |
| Farms | 75% | Final real-role and lifecycle edge-case acceptance |
| Farm Assets / Equipment / Resources | 70% | Real-role lifecycle and lineage edge cases |
| Farm Records | 40% | Append-only semantics, atomicity and history acceptance |
| Crops / Crop Lifecycle | 60% | Parent/ownership and stage/season acceptance |
| AI Intake / Guided Capture | 40% | Multilingual original/English storage, confidence and resumable voice E2E |
| Livestock / Veterinary | 55% | Complete health/production and reminder workflows |
| Inventory | 40% | Lots, movements, reservations, returns and valuation |
| Finance / Accounting | 45% | Accounting/reconciliation; live money movement remains gated |
| Marketplace | 65% | Typed workflows, trust/disputes and authenticated role acceptance |
| Shop | 75% | Shopper discovery slice promoted; complete order/request acceptance remains |
| Context / Eligibility | 35% | Policies for all offering types and typed handoff |
| Notifications / Alerts | 55% | Event coverage, permission matrix and adapter acceptance |
| Reports / Analytics | 60% | Role/farm/date scope, export UX and performance acceptance |
| Search / Discovery | 20% | Shared indexed search and relevance |
| Documents / Photos / Video / Media | 30% | Durable safe storage, scanning, signed access and retention |
| Messaging / Collaboration | 45% | Delivery/read, abuse, attachment and notification integration |
| AI Platform / Agent Runtime | 35% | Local inference, safe tools, cancellation and evaluation |
| Security / Privacy / Consent | 40% | Threat model, dependency remediation and access review |
| External Integrations / Events | 15% | Versioned contracts, idempotency, retries and observability |
| Additional Agri Domains | 0% | Deferred until core contracts stabilize |
| Knowledge / Education | 0% | Deferred later breadth |
| Production / Operations | 25% | Restore drills, monitored deployment, runbooks and release controls |

**Portfolio estimate:** 45% average across 29 inventory entries; 56% average across the first 17 core platform/domain entries (rounded). **Strictly COMPLETE modules: 0/29** under the roadmap's full Definition of Done; several modules have promoted or tested functional slices, but still have explicit release/real-role gates. These percentages are directional planning estimates, not test coverage or a substitute for module acceptance evidence.

## Gate 1 governance hardening — 2026-10-31 08:47 IST

- God Configuration updates and rollbacks require an 8–500 character reason at the controller and service boundaries.
- God Configuration lookup, pre-change/pre-rollback snapshot, versioned mutation and actor-attributed audit event execute in one Serializable transaction. Audit failure rolls back the state change and snapshot; prior audit history is immutable.
- Admin access-matrix visibility updates require an 8–500 character reason and persist the SystemSetting plus actor/IP/user-agent audit event in one Serializable transaction.
- God validation-policy persistence uses the real Prisma $transaction API; the test mock now targets that exact API.
- Focused regression after this increment: God Configuration and Permission Admin, 2 suites / 12 tests passed.
- Full backend regression, production builds, complete 137-route method-level authorization review, Admin UI Registry reconciliation and authenticated real-role acceptance remain release gates. Do not infer completion from controller-level JWT guards alone.
- No direct database writes, permission grants, live toggles, schema migrations or Docker volume operations were performed.

## Notifications module-off lifecycle boundary — 2026-10-31 08:56 IST

- When Notifications is disabled, new provider connections, message sends and new recipient-consent records are blocked by the canonical module lifecycle policy.
- User safety and data-control actions remain available while disabled: revoke an existing consent record, disconnect the user's own provider connection, and read existing consent/history. Feature-off must not trap users in a connected provider or prevent consent withdrawal.
- This boundary is covered by MessagingIntegrationService regression; full suite result is pending at this checkpoint.

## High-risk credential and AI model registry audit integrity — 2026-10-31

- Database credential rotation now requires an 8–500 character reason at the God Mode controller and service boundaries. The service captures the pre-change .env and process environment before altering the database role. If runtime configuration or the audit event fails, it restores the prior database password, .env, and process variables; if compensation fails, it returns a fail-closed service-unavailable error instructing operators not to restart until credentials are reconciled.
- AI model link/unlink/evaluation/activation changes require an 8–500 character reason collected in the God Mode UI and validated by the API, and snapshot the canonical model-link registry before mutation. If the actor-attributed audit event fails, the prior registry document is restored only when the current version still matches the just-written version. A concurrent newer change prevents automatic rollback and returns a service-unavailable error rather than overwriting it.
- Focused governance regression for Database Credential, AI Model Link, God Configuration and Permission Admin: 5 suites / 26 tests passed.
- TypeScript AST inventory enumerated 137 POST/PATCH/PUT/DELETE handlers across 19 controllers. Public exceptions are explicitly classified: throttled registration/login/refresh; session-keyed Marketplace visitor view; and three HMAC-SHA256-signed sandbox payment/refund/chargeback webhooks. Logout and other protected routes use JWT guards. This is a route inventory; service-level authorization and real-role acceptance remain release gates.

## Approval-required God Configuration fail-closed boundary — 31 October 2026

God Configuration entries with approvalRequired=true now reject direct update and direct rollback before snapshot/write/audit mutation. The current schema has no dedicated governance-approval record/workflow; therefore the API fails closed rather than treating a God identity or a free-text reason as approval. The structured approval-request/independent-approver workflow remains a Gate 1 due item and requires a schema-backed, audited implementation plus authenticated real-role acceptance.

## Final verification checkpoint — 31 October 2026

- Full backend regression after approvalRequired fail-closed checks: 77 suites / 755 tests passed.
- Backend Nest production build: exit 0.
- Frontend TypeScript/Vite production build: exit 0; main bundle 524.02 kB (162.23 kB gzip), existing non-fatal chunk-size advisory.
- Full Playwright browser regression after God Mode reason UI change: 28/28 passed in 4.5 minutes with one worker. Two earlier failures under parallel test/build load were rerun serially and passed; the serial full run is the accepted result.
- Prisma migrate status: 59 migrations found; database schema up to date. No migration was applied.
- git diff --check: passed.
- Worktree remains intentionally uncommitted and unstaged. CBA C → B → A has not been run because Gate 1 acceptance remains open.
- Strict module completion remains 0/29 until each module satisfies its full Definition of Done; engineering estimates remain 45% portfolio / 56% for the first 17 core entries.
- Remaining Gate 1 blockers: complete service-level review/negative tests for the 137 route handlers; Admin UI Registry reconciliation with an authorized actor; schema-backed independent approval workflow (approvalRequired direct changes now fail closed); Admin/Super Admin/God setting parity and real-role acceptance.


## Independent high-risk God Configuration approval workflow - 2026-11-01

- High- and critical-risk God Configuration definitions are approval-required by default. Direct update and direct rollback remain fail-closed for those entries.
- The canonical GodConfigurationApproval record stores the requester, independent approver, action, reason, proposed JSON value, requested configuration version, optional rollback snapshot version, expiry, decision, applied version and timestamps.
- Only the canonical active SYSTEM_GOD identity can submit a proposal. A different active SUPER_ADMIN with ADMINISTRATIVE authority must approve or reject it. The requester cannot decide their own request; the SYSTEM_GOD identity is not an independent approver.
- Requests are version-bound and expire after seven days. One pending request per configuration is enforced by a partial unique database index. Stale configuration versions are rejected without applying the proposal.
- Approval applies the proposed update or rollback, captures the pre-change snapshot, records the decision and writes actor-attributed audit history in one Serializable transaction. Rejection and expiry are also recorded with decision reason and audit.
- God Mode exposes proposal controls for eligible editable approval-required configurations. The Super Admin control plane exposes the independent approval queue and reason-required approve/reject actions.
- Migration 20261101010000_god_configuration_approvals was deployed to the development PostgreSQL database. Prisma reports 60 migrations and schema up to date. This is an additive governance table/index; no existing records or grants were rewritten.
- Focused governance regression: 3 suites / 24 tests passed. Backend Nest build exit 0. Frontend TypeScript/Vite build emitted a successful Vite production bundle; final exit marker is being confirmed. Full backend regression after the fixture update is running.
- Gate 1 remains OPEN. Remaining gates include method-level review/negative tests across 137 write handlers, authorized Admin UI reconciliation of the two missing Reports EXPORT permission rows (171/171 coverage, no grant changes, six stale entries preserved), full Admin/Super Admin/God real-role acceptance, and final CBA promotion.



## Authorization route inventory delta - 2026-11-01

The independent God Configuration approval request and Super Admin approval-decision endpoints add two protected write handlers. Current structural inventory is 139 POST/PATCH/PUT/DELETE handlers across 19 controllers: 132 JWT-protected, 3 throttled public authentication routes and 4 constrained public Marketplace routes. The two new handlers are included in the outstanding method-by-method service-policy review and negative-test gate.



## Gate 1 independent approval workflow - final verification - 2026-11-01 01:16 IST

- Approval workflow focused regression after requester-account revalidation and expiry handling: 3 suites / 25 tests passed.
- Full backend regression: 79 suites / 770 tests passed.
- Backend Nest production build: exit 0.
- Frontend TypeScript/Vite production build: exit 0; main chunk 524.02 kB (162.24 kB gzip), existing non-fatal >500 kB advisory.
- Full Playwright regression: 28/28 passed in 4.9 minutes with one worker.
- Prisma migrate status: 60 migrations found; database schema up to date, including 20261101010000_god_configuration_approvals.
- git diff --check passed.
- PMD DOCX ZIP integrity and word/document.xml parse passed after adding the approval standard.
- The approval workflow now revalidates that the requester still holds active SYSTEM_GOD authority when an independent Super Admin decides. Expired requests are closed as EXPIRED without applying a configuration change.
- Current structural write-route inventory: 139 handlers across 19 controllers (132 JWT-protected, 3 throttled public auth routes, 4 constrained public Marketplace routes).
- No CBA commit/push has been performed. Existing changes remain uncommitted and unstaged.
- Gate 1 remains IN PROGRESS. Still due: method-by-method semantic review and negative tests for all 139 write handlers; authorized Admin UI reconciliation of exactly two missing Reports EXPORT permission rows with 171/171 coverage, no role-grant changes and all six stale entries preserved; authenticated real-role approval and Admin/Super Admin/God parity acceptance; final CBA C -> B -> A promotion.



## Runtime module wiring and configuration eligibility checkpoint - 2026-11-01 01:26 IST

- The first backend restart exposed an import cycle after SuperAdminControlModule imported GodModeModule (GodModeModule includes AI dependencies). The backend was stopped, the service was split into a dedicated GodConfigurationModule (Prisma, Audit and Registry only), and both God Mode and Super Admin now import that shared module. SuperAdminControlModule no longer imports the AI-bearing GodModeModule.
- Backend Nest build after the module split: exit 0. KrishiKendram backend systemd service is active after restart; API protected-route smoke returns expected 401 without a token, and frontend HTTP smoke returns 200.
- Startup initialisation updated database flags: 28 God Configuration records total; 25 HIGH/CRITICAL records now have approvalRequired=true; 3 LOW/MEDIUM records have approvalRequired=false. All 28 remain editable=false / metadata-only. This is intentional: no setting is made editable until its control contract, allowed values, runtime consumer and validation are defined. The approval workflow is implemented, but there are currently zero live eligible configurations and no claim of real-role approval completion.
- Full backend regression after module wiring: 79 suites / 770 tests passed. Frontend build after expiry-feedback handling: exit 0. The 28/28 full Playwright run preceded only the small expired-result feedback message change; frontend production build after that change passed.
- Migration 20261101010000_god_configuration_approvals remains deployed; 60 migrations and schema up to date. No data reset or volume operation occurred.



## Gate 1 final test and runtime checkpoint - 2026-11-01 01:32 IST

- Added controller-level coverage for the God Mode approval request and Super Admin approval queue/decision endpoints. Focused governance/controller regression: 4 suites / 35 tests passed.
- Full backend regression after all controller tests and final error-message changes: 79 suites / 773 tests passed.
- Backend Nest production build after final backend source changes: exit 0.
- Backend systemd service remains active; protected API smoke returned 401 unauthenticated as expected; frontend returned HTTP 200.
- Full Playwright regression remains 28/28 passed. The subsequent UI change only distinguishes an expired approval result from an applied approval; the frontend production build after that change passed exit 0.
- No CBA commit/push. The current branch still has the full pre-existing uncommitted platform, AI, Marketplace and documentation work.



## Public write-route hardening and remaining authorization review - 2026-11-01

- All seven public write exceptions are now accounted for: three throttled authentication routes and four Marketplace routes. Listing views are throttled at 60/minute and use hashed anonymous session keys; three sandbox webhooks are throttled at 300/minute and require HMAC-SHA256 over raw body. Sandbox payment events remain simulation-only.
- MarketplaceModule has its own named marketplace throttler. A development burst test observed 429 responses after repeated anonymous listing-view requests.
- Current structural inventory is 139 write handlers across 19 controllers: 132 JWT-protected and seven public exceptions. The remaining method-by-method service-policy review and negative tests apply to the 132 authenticated handlers. The per-method structural checklist is docs/AUTHORIZATION-WRITE-HANDLER-CHECKLIST-2026-11-01.md.

## Version-bound mutation safety — 2026-11-01

Versioned registry/configuration writes must use optimistic concurrency checks across every asynchronous boundary. Capture the version before external or runtime validation, compare the persisted version immediately before commit, and reject stale writes. Compensation/rollback is conditional on the written version remaining current. This applies to local AI provider/model registries as well as platform configuration.

## Marketplace Admin control-plane integration — 2026-11-01

The Admin Modules page provides the Marketplace fee/tax governance surface. It separates Admin fee configuration and tax-draft creation from Super Admin tax-policy changes, review approval and profile retirement. Reason capture, qualified review references, actor-attributed audit and immutable historical quote snapshots are required. This is one governance slice; the Marketplace/Finance/Inventory module group remains subject to payment, settlement, inventory/finance integration and real-role acceptance gates.

## Farm root lifecycle + Finance/Inventory Registry semantic review tranche — 2026-11-01 17:53 IST

- Completed the remaining four Farm root write handlers: create, update, archive and restore. Create authorizes before Registry validation and writes Entity/Farm/owner relationship/audit atomically; update authorizes against minimal context before Registry validation and uses an active-state conditional update plus transactional audit; archive uses an active-state claim, terminates temporal relationships and audits in one transaction; restore resolves the last owner, authorizes, atomically claims the archived state, recreates the owner relationship and audits.
- Reviewed all three Finance write handlers: create, update and archive. Farm/resource authorization precedes field validation; financial type, category, amount, currency, reference, notes and event timestamp are centrally validated; writes and actor audit share a transaction.
- Reviewed all four Inventory write handlers: item create/update/archive and stock transaction. Stock movement uses conditional balance updates, append-only movement records, actor audit and low-stock notification within the transaction. Marketplace sale decrement remains an Inventory-owned domain operation invoked with the caller's transaction.
- Closed central Registry coverage gaps: added an append-only inventoryTransaction resource with typed movement fields/capabilities; added FinancialRecord type enum and occurredAt datetime definitions; all transaction writes now validate through the Registry, including opening stock and Marketplace sale movements.
- Corrected a stock-adjustment edge case: zero quantity is now permitted only for ADJUSTMENT so an item can be reconciled to zero before archive; STOCK_IN and STOCK_OUT remain strictly positive. Registry and DTO constraints now agree.
- Focused regression: 7 suites / 99 tests passed, including new Finance/Inventory Registry contract assertions and zero-adjustment cases. Backend production build is running; final exit marker must be checked before marking the build passed.
- Cumulative authenticated write-handler semantic review: 88/132 (66.7%); 44 remain. This is an authorization-review metric, not a whole-module completion percentage.
- No database writes, migration operations, permission-grant changes, commit or push performed.

## Full backend regression verification — 2026-11-01 18:00 IST

- Fresh full backend Jest regression after Farm root, Finance, Inventory and Registry changes: 80 suites / 799 tests passed (exit 0).
- The stale Livestock follow-up fixture now supplies a recordedAt earlier than nextDueAt; the production invariant remains enforced.
- Fresh backend production build is running for the final changed tree; its exit marker is pending and must be checked before release claims.

## Final changed-tree backend verification — 2026-11-01 18:01 IST

- Full backend Jest regression: 80 suites / 799 tests passed, exit 0.
- Backend Nest production build on the final changed tree: exit 0.
- git diff --check passed at the previous checkpoint; rerun after the final documentation edits.
- Admin real-role acceptance, authorized Reports EXPORT Registry reconciliation, remaining 44 authenticated write-handler reviews and frontend end-to-end acceptance remain open.

## Auth / Intake / Notifications / Credential Registry tranche — 2026-11-01 18:05 IST

- Reviewed authenticated Auth logout: refresh-token hash invalidation and lastSeenAt update are atomic with actor-attributed LOGOUT audit.
- Reviewed Intake translate/create: translation is model inference only and does not persist; create authorizes farm-record creation before sending content to the extractor, enforces reviewed/confirmed English meaning for non-English input, preserves original-language and English provenance, and commits Crop + FarmRecord through owning services in one transaction.
- Reviewed Notifications markRead and markAllRead: both scope mutations to the authenticated user and active retention window; markRead is idempotent and does not disclose another user's notification.
- Reviewed Registry credential-artifact settings PATCH: Super Admin boundary is enforced; canonical root credential artifacts are intentionally immutable. The service now rejects attempts to enable pattern files or disable canonical password files rather than silently accepting an ineffective change.
- Focused regression: 5 suites / 31 tests passed, including new logout audit and immutable credential settings coverage.
- Cumulative authenticated write-handler semantic review: 94/132 (71.2%); 38 remain. This remains a handler-review metric, not module completion.
- Fresh full backend regression and production build after this tranche remain due.

## Marketplace buyer/seller profile, consent, messaging and listing-Q&A tranche — 2026-11-01 18:18 IST

- Reviewed 10 authenticated write handlers: buyer profile save/revoke consent; seller profile visibility policy/profile update; favorites add/remove; listing questions create/answer; Marketplace messages send/read.
- Closed a central Registry gap by adding generic typed array validation (item type, enum allowlist, item length, min/max item count) and a MarketplaceBuyerProfile resource with owner-only capabilities and field definitions for persona, purpose, optional business/region/scale, crop interests, module targets and explicit consent.
- Buyer profile saves now validate every supported field through Registry and commit profile upsert plus audit in one serializable transaction. Unsupported cross-module targets are rejected rather than silently filtered.
- Consent revocation now commits the revocation, clears module targets and writes actor-attributed audit in one serializable transaction. It remains callable even if Marketplace features are disabled.
- Seller visibility-policy changes now validate an 8–500 character reason and commit system-setting update plus audit in one serializable transaction.
- Focused Marketplace + Registry regression: 5 suites / 36 tests passed.
- Cumulative authenticated write-handler semantic review: 104/132 (78.8%); 28 remain. This is not whole-module completion.
- Fresh full backend regression/build after this tranche remain due; no commit or push.

## Marketplace trust, settlement and governance tranche — 2026-11-01 18:31 IST

- Reviewed seven authenticated Marketplace write handlers: create trust case, resolve trust case, revoke restriction, create payout hold, release payout hold, run reconciliation and update feature flag.
- Closed Admin/Super Admin/God parity gaps: SYSTEM_GOD authority tier is now passed from JWT request context through controller to trust, restriction, payout-hold and reconciliation services. Read-side governance lists also accept God authority.
- Trust-case decisions, restriction revocations and payout-hold releases now use conditional state claims inside serializable transactions, preventing duplicate concurrent decisions/releases.
- Payout-hold capacity is recalculated from active holds inside the serializable transaction, preventing concurrent holds from exceeding the seller-net ceiling. Payout hold/release remain governance-ledger records only; no money movement is enabled.
- Governance reasons are bounded to 8–500 characters. Feature toggles, trust decisions and restriction changes remain actor-audited.
- Marketplace reconciliation now keyset-paginates ledger entries, payments and refunds in pages of 1,000; it no longer silently truncates at 10,000 / 5,000 / 5,000 records. A regression covers 1,001 ledger entries.
- Focused Marketplace service, settlement, buyer profile and seller governance tests passed. Fresh full backend regression: 83 suites / 814 tests passed, exit 0. Fresh backend Nest production build exit 0.
- Cumulative authenticated write-handler semantic review: 111/132 (84.1%); 21 remain. Remaining write groups: RFQ (4), reviews (3), quote/order/payment/delivery lifecycle (14). This is a handler-review metric, not whole-module completion.
- No commit or push. Existing branch/worktree preserved.


## CBA continuity architecture and recovery obligation — 2026-11-09

KrishiKendram's A/B/C repository model is a continuity architecture:
- C Development → B Integration → A Canonical; no direct C → A promotion.
- Each promotion is gated by reviewed changes, tests/builds, migration checks, branch ancestry, commit hashes and remote verification.
- Each checkpoint preserves full A/B/C working trees (including hidden, ignored and untracked content), all-ref Git bundles, working-tree/index state, SHA-256 manifests and deployment configuration.
- PostgreSQL is backed up independently from Git using a custom-format logical dump and globals capture; the dump must be restored into an isolated database and compared with live schema/migration and representative data counts.
- Project policy: retain one verified consolidated recovery set on D:. An off-site or separate-physical-media copy is not required for project completion. Record the same-physical-disk limitation as residual risk, not a release gate.
- Restore instructions must cover source, configuration/secrets, Docker/PostgreSQL, application startup and end-to-end acceptance.

The operational procedure and current recovery evidence are defined in [CBA-DISASTER-RECOVERY-RUNBOOK.md](CBA-DISASTER-RECOVERY-RUNBOOK.md). RPO/RTO and retention remain operational policy values to document. No offsite destination is required. CBA closes when the retained local recovery set, checksums, repository recovery rehearsal and database restore evidence are verified; repository alignment is tracked separately.

## Central Registry role-grant architecture — 2026-11-09

Role assignment policy is part of the canonical resource capability contract. Capability declarations may include roleGrants indexed by scope. This keeps role-to-capability mapping beside the resource/action/scope definition rather than scattering Marketplace exceptions through seed logic or controllers.

Marketplace is cross-sector. All registered account roles receive the declared participant OWN capabilities for their own Marketplace records. The runtime owner boundary remains strict: OWN succeeds only when ownerId equals the authenticated user ID. This does not expose another user's listing, order, message, RFQ, review or refund. GLOBAL moderation and administrative operations are assigned only to ADMIN and SUPER_ADMIN. PUBLIC access remains a separately reviewed route policy; SYSTEM_GOD continues through the canonical God Mode root decision.

An authenticated Admin/Super Admin control-plane workflow compares Registry-declared role grants with persisted RolePermission rows. Reconciliation is additive, reason-required, Serializable and audit-atomic. It inserts only missing declared grants, preserves extra/stale grants for manual review and never removes role grants. The Registry resource-permission reconciliation remains a separate operation and must run first when permission rows are missing. No direct SQL or unaudited seed execution may substitute for the live Admin workflow.

Live development database acceptance on 2026-11-09: 758/758 declared role grants persisted, 648 inserted by one audited Admin transaction, zero removed, zero stale. Resource permission coverage is 189/189 with six historical stale permission rows preserved. Real-role API tests cover Admin, administrative Super Admin, SYSTEM_GOD, Farmer, Buyer and Merchant. Buyer and Merchant own-workspace reads pass across listings, orders, favourites, messages, RFQs and profiles; tax-profile review remains administrative.

God Configuration remains fail-closed: current configuration records are metadata-only and non-editable. A typed stable-ID allowlist and Registry-backed value validation must precede any activation of editable settings, even where the independent approval workflow already exists.

## Farm workspace entry navigation — 2026-11-09

The dashboard Farm Overview list is an interactive selector. Selecting a farm navigates to /app/farms?farmId=encoded-farm-id, and FarmsPage resolves the requested ID against the user's returned active farm list before setting the active farm. A query parameter is navigation state only, never an authorization grant. All data operations continue through backend ownership/FarmAccess authorization. The overview card must be a semantic button with keyboard support and visible focus styling. Playwright acceptance confirms a three-farm dashboard opens the specifically selected farm, and the frontend production build passes.

## God Configuration policy and independent approval — 2026-11-15 01:32 IST

God Configuration must be driven by a typed stable-ID policy registry, not arbitrary JSON or mutable database flags. Each setting requires a reviewed value schema, allowed field list, validator, risk classification, approval requirement, snapshot policy, owner/dependency/restart contract and verified runtime consumer. Default state remains metadata-only; the current mutation allowlist is empty.

HIGH/CRITICAL changes require version-bound requests and an independent active administrative Super Admin. Revalidate stable ID, schema, requester and approver authority, lifecycle, expiry and current version at decision time. Snapshot, state update, approval decision and audit must commit atomically. Rollback follows the same policy.

Checkpoint 15 November 2026: 43/43 focused backend tests, backend build, Prisma validate/generate, frontend production build and 2/2 approval-queue browser tests passed. No setting is currently allowlisted and no shared-database migration was applied. Authenticated DB-backed acceptance and Gate 1 closure remain due.

## Registry stale-permission handling — 15 November 2026

Registry declarations are authoritative for resource-specific authorization. PermissionService must filter persisted resource permission rows through current declared capabilities before AuthorizationService evaluates role or access grants. Stale rows are preserved for audit/retention review, but must not authorize undeclared actions. Append-only resources such as Farm Records retain READ/CREATE only; do not restore UPDATE/DELETE merely to match historic permission rows.

Live evidence: 189/189 resource capabilities covered; 758/758 role grants covered; 6 stale FarmRecord UPDATE/DELETE rows have zero access grants and are filtered by Registry enforcement. Admin, administrative Super Admin and Farmer were denied these stale actions in live DB-backed tests.


## 2026-11-15 — Mandatory concurrent-state claim and write-handler verification standard

- Every sensitive state transition must revalidate the observed prior state in the same database transaction that performs the write. Prefer conditional updateMany/compare-and-swap claims over read-then-unconditional-update patterns; if the claim loses, fail closed and do not emit downstream audit, notification, ledger or payout-hold side effects.
- Provider event processing must verify HMAC over the raw body, bind event IDs to payload hashes, make replay handling idempotent, and atomically claim the expected prior payment/refund/chargeback state before ledger or audit writes. Sandbox payment flows remain simulation-only and must never imply or perform real funds movement.
- Marketplace order, delivery, RFQ, review, refund and chargeback decisions must enforce actor/participant boundaries, Registry-backed field contracts, feature gates, bounded reasons where governance decisions occur, and transactionally coupled actor audit.
- Authorization verification is tracked separately from module completion. The current write-handler inventory has 132/132 authenticated handlers semantically reviewed and all seven public write routes separately accounted for; this is not a whole-module completion percentage or release approval.


## 2026-11-15 — Gate 1 Admin UI acceptance checkpoint

- Admin UI Playwright passed 4/4 across permission/Registry reconciliation, independent God Configuration approval and rejection, and module lifecycle administration.
- Permissions UI keeps resource permission reconciliation separate from Registry role-grant reconciliation; both are additive, reason-required and preserve stale records for review. System UI exposes the independent high-risk approval queue with reason-required decisions. God Mode only shows mutation proposal controls when the canonical setting is explicitly editable; the current allowlist remains empty and metadata-only settings stay non-editable.
- Live DB-backed role acceptance remains 6/6. Resource capability coverage 189/189; Registry-declared role grants 758/758; zero missing. Six stale FarmRecord UPDATE/DELETE rows remain preserved and filtered, with no active access grants.
- These UI and authorization checks do not replace the full backend regression or C→B→A recovery/promotion gate.


## 2026-11-15 — Shared resource-name field and full regression acceptance

- Generic resource `name` is a shared central Registry field contract, not a Crop-only field. It is now defined in the shared generic-resource field-definition module and registered by RegistryModule. Resource-specific requirements remain overlays on the shared definition; do not duplicate generic fields inside individual module registries.
- Crop resource validation tests must include the shared generic definition when checking all resource field references. Field validation tests must test the actual canonical definition, not a similarly named guessed field.
- Full backend regression after the Registry correction and Marketplace concurrency hardening: 84 suites / 860 tests passed, exit 0. The two initial failures were test-contract mismatches and were corrected without weakening production authorization.


## Gate 2 Identity / Authentication / Users — multi-device session increment — 2026-11-15 13:23 IST

The canonical Gate 1 package is promoted at fb252d5. Gate 2 is now the active development phase on cto/identity-session-management-20261115.

The AuthSession lifecycle is now implemented:
- One independent AuthSession per login/device, with session ID claims on access and refresh JWTs.
- Refresh-token hashes are stored per session and rotated using a conditional update inside a Serializable transaction.
- JwtStrategy checks session ownership, revocation and expiry on every authenticated request, enabling immediate server-side revocation.
- Users can list active sessions, revoke one other device, revoke all other devices, or log out the current device.
- Password changes, account-status transitions, history restores and pending-deletion requests revoke active sessions transactionally.
- Legacy single-refresh-token users are migrated exactly once on their next valid refresh; the old token is replaced by a session-bound token.
- Security & Sessions page is available in authenticated navigation. User-Agent is bounded to 512 characters; raw IP addresses are not stored in AuthSession.

Migration 20261115133000_auth_sessions was applied after a pre-migration custom-format PostgreSQL dump and globals capture were saved to D:. The dump, globals file and restore-list all passed SHA-256 verification. No database reset, Docker volume deletion or destructive migration was performed.

Verification:
- Prisma validate/generate: PASS.
- Focused Auth/JWT/Users tests after legacy migration: 5 suites / 56 tests passed.
- Full backend regression after the session lifecycle and account-revocation tranche: 85 suites / 866 tests passed. The later legacy-token compatibility branch has its own focused regression.
- Backend TypeScript no-emit compile and Nest production build after the legacy-token change: exit 0.
- Frontend TypeScript/Vite production build: exit 0; known main bundle warning approximately 525.71 KB minified.
- Backend user systemd service restarted and API health returned HTTP 200.

Gate 2 is not complete. Remaining work: live authenticated real-role session API/browser acceptance; account recovery with expiring single-use challenges and an actual configured delivery adapter; organization membership/invitation lifecycle; user profile/contact verification/consent lifecycle; full Gate 2 acceptance and C→B→A promotion. Do not expose recovery tokens or claim account recovery complete without delivery and abuse-control evidence.


### Gate 2 live session API acceptance update — 2026-11-15 13:28 IST

- Live authenticated Super Admin API acceptance passed: active session listing/current-device marker (HTTP 200), single-device revoke (HTTP 200), revoke-others (HTTP 200, exactly one other session revoked), current-session preservation (HTTP 200), and immediate request denial after revoking the current session (HTTP 401).
- Three synthetic acceptance sessions were created and all were revoked. No existing user's active session was changed. Database audit/revocation evidence recorded USER_REVOKED and USER_REVOKED_OTHERS.
- Remaining frontend gate: browser E2E of the Security & Sessions page. Gate 2 still remains open for account recovery/delivery, organization lifecycle and user-profile lifecycle.


### Gate 2 Security & Sessions browser acceptance — 2026-11-15 13:35 IST

- Added frontend Playwright acceptance for the signed-in device screen.
- Result: 2/2 passed with one worker. Tests cover current-device identification, active-device listing, single-device revocation, revoke-all-other-devices and preservation of the current session.
- The test fixture supplies the expected AI Voice Agent manifest shape; the initial fixture's generic empty-array response was corrected. No VoiceAgent production change was required.
- Security & Sessions API and browser acceptance are now green. Remaining Gate 2 work is account recovery/delivery, organization lifecycle, user-profile lifecycle and the complete CBA promotion gate.


### Gate 2 C-branch CBA checkpoint — 2026-11-15 13:40 IST

- Commit 8b15ad10bac03280264bc18889fd7948b75a474f records the multi-device session tranche.
- The all-ref Git bundle and SHA256 manifest are verified under D:\KrishiKendram\08-Recovery-Backup\2026-11-15-auth-sessions\repo\.
- Development branch cto/identity-session-management-20261115 was pushed to the Integration remote; git ls-remote confirmed the exact commit SHA.
- This is a development-branch checkpoint only. Gate 2 remains open, so Integration main and canonical origin/main are intentionally unchanged.


### Gate 2 account recovery implementation — 2026-11-15
- Implemented password recovery challenge persistence, request/reset endpoints, email adapter, public forgot/reset UI and sign-in link.
- Security: generic response independent of account existence; SHA-256 token hash with server-side pepper; 20-minute expiry; single-use consumption; identifier/IP request limits; Registry password policy; audit trail; revoke all active sessions on reset.
- Database migration 20261115140500_password_recovery_challenges is applied. Focused service tests pass 5/5; backend build and frontend production build pass. Live request API smoke returned the generic 201 response; invalid-token reset smoke returned the expected 400 response.
- SMTP_HOST, EMAIL_FROM and APP_BASE_URL are absent from the active backend environment. Actual email delivery and real-user link completion remain unverified, so the recovery delivery gate remains open pending SMTP configuration.

## Gate 2 identity/profile lifecycle checkpoint — 2026-11-15
The self-service profile API and `/app/profile` workspace expose only display name, preferred language and preferred input method. Contact identifiers remain read-only until expiring, single-use, rate-limited email/mobile verification challenges are implemented. User privacy consent must be purpose-scoped, append-only/revocable and historically auditable. Marketplace buyer consent and outbound messaging-recipient consent are separate domain agreements.

## Module availability and route ownership — 2026-11-15
Every authenticated application route is mapped to a canonical Registry owner. Child workspaces inherit their owner (Crops → Farms, Shop → Marketplace, profile/organizations/sessions/activities/history → Platform). Portal navigation reflects lifecycle state, and disabled workspaces show a warning while preserving permitted existing-record/history reads. Server-side AuthorizationService remains authoritative and blocks new mutations when a module is disabled. Safe lifecycle status is available to authenticated users; Registry definitions and governance remain Super Admin-only.

The current top-level Registry lifecycle set comprises Platform, Farms, Livestock, Marketplace, Inventory, Finance, Notifications and Reports & Analytics. Farm Assets and Farm Records are embedded within Farms. Shared Search, Documents/Media, broad Messaging/Collaboration, External Integrations/Events, Additional Agri Domains and Knowledge/Education remain planned/not complete; do not expose placeholder navigation entries.

## Profile and availability verification — 2026-11-15
Verified evidence: backend 5 suites / 96 tests; backend build exit 0; frontend TypeScript/Vite production build exit 0; serial browser acceptance 2/2 for module availability and profile save/reload; `git diff --check` passed. Gate 2 remains open for purpose-scoped platform privacy consent, verified email/mobile changes, authenticated live-role acceptance, full regression and CBA promotion.


## Ecosystem-first completion and integration policy — 2026-11-16

The project is not completed by finishing isolated modules in sequence. All active and planned modules must be assessed as one connected Agri-OS. A module may be functionally implemented while its completion remains OPEN until its upstream/downstream contracts and end-to-end journeys pass.

Before closing or materially changing any module, maintain a dependency and compatibility matrix covering: canonical module owner and lifecycle; Registry resources/fields/enums/validation/capabilities; identity/profile/organization and role/scope authorization; consent and privacy purpose; domain data ownership and service/API contracts; transaction boundaries, idempotency and event/outbox behavior; audit/history/provenance/evidence; notifications, messaging, search, media/documents and external integrations; route/menu/feature visibility; migrations and schema compatibility; UI states/accessibility/mobile; and authenticated end-to-end journeys across every affected module.

Implementation order is dependency-driven, not silo-driven. Shared foundations are completed where they unblock several modules; then connected vertical workflows are implemented and tested across all affected domains. Do not declare a module COMPLETE because its own screen/API/tests pass if another module's contract, permissions, data consistency, events, or user journey is still broken. Do not repeatedly polish a working module while known due integration gaps remain elsewhere.

Each work package must identify the impacted modules, shared services, required contract changes, migration impact, regression scope and acceptance evidence before implementation. After changes, run targeted tests for each affected domain plus cross-module integration tests, full relevant regressions, builds, runtime and migration checks. Keep functional, integration, security, operational and production-readiness status separate. Mark external provider-dependent steps as blocked by configuration/provider access rather than falsely complete.

Preserve all existing work and recovery artifacts. No destructive database operation, migration deployment, commit or push without reviewed diffs, verified backup, migration reconciliation and the existing CBA acceptance gates. The root execution checkpoint must record completed work, remaining work, affected modules, blockers, test evidence and next dependency-driven actions. This policy supersedes any interpretation of the older 'one module at a time' wording that would prevent cross-module integration work.


The working dependency and cross-module journey map is maintained in docs/ECOSYSTEM-INTEGRATION-MATRIX-2026-11-16.md. Update that matrix whenever a module contract, dependency, data owner or end-to-end workflow changes; it is a required cross-check for module acceptance.
