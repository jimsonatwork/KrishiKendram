# PMD Addendum — Module Availability and Profile Lifecycle
**Date:** 15 November 2026

## Module availability is part of completion
A module is not complete merely because its backend model, controller, or frontend page exists. Every authenticated application route must declare its owning canonical Registry module. Child workspaces inherit their parent module lifecycle; they must not create duplicate lifecycle identities or duplicate sources of truth. User navigation and direct-route behavior must reflect persisted lifecycle state.

When a module is disabled, the platform must block new mutations server-side while preserving permitted reads of existing records, activity/history, audit, dispute handling, consent withdrawal, and provider disconnect/data-control operations. Hiding a menu item is not authorization. Backend authorization remains authoritative. Do not expose empty placeholder pages for planned modules.

Every module acceptance gate must verify Registry ownership, lifecycle/dependency state, user-facing route and navigation, role/scope permissions, disabled/deprecated behavior, direct URL handling, API denial of new writes, and preservation of permitted historical reads. Planned modules remain in the roadmap until their complete vertical slices are implemented.

## User profile and consent lifecycle
Self-service profile editing may update only approved preference fields through an owner-scoped API and the canonical Registry-backed UsersService path. Email and mobile identifiers remain read-only until a separate expiring, single-use, rate-limited verification challenge proves control of the new contact point. The current verified identifier remains active until the replacement is verified.

Platform-wide privacy consent must be purpose-scoped, policy-versioned, actor-attributed, historically auditable, and revocable. Marketplace buyer-profile consent and third-party messaging-recipient consent are distinct domain agreements and must not be treated as global platform consent.

## Availability classification at this checkpoint
Existing top-level Registry lifecycle modules are Platform, Farms, Livestock, Marketplace, Inventory, Finance, Notifications, and Reports & Analytics. Farm Assets and Farm Records are embedded within Farms; Crops is a Farms-owned child workspace; Shop is a Marketplace-owned child workspace. Shared Search, Documents/Media, broad Messaging/Collaboration, External Integrations/Events, Additional Agri Domains, and Knowledge/Education remain planned or incomplete and must not be represented as available modules until their full implementation and acceptance gates pass.

## Integration status
This addendum is cross-referenced by the CTO Execution Bible, Master Blueprint, Module Roadmap, and Module Availability Audit. The canonical PMD file `Absolutely KK PMD.docx` has not been modified in this checkpoint because `python-docx` is not installed in the remote development environment; preserve this addendum for controlled PMD integration rather than changing the DOCX package with an unverified workaround.


## Ecosystem-wide integration completion standard — 2026-11-16

KrishiKendram must be completed as one connected Agri-OS, not as isolated modules. A module is not complete until its own workflows and every affected upstream/downstream integration are accepted. Before changing or closing a module, cross-check its dependencies and compatibility with the Central Registry, identity/profile/organization, role and scope authorization, consent/privacy, domain data ownership, API/service contracts, transactions/idempotency/events, audit/history/provenance, notifications/messaging, search/media/documents, external integrations, module lifecycle, route/menu visibility, migrations, UI states and authenticated end-to-end journeys.

Implementation must follow dependency order across connected workflows. Shared foundations may be advanced when they unblock multiple domains; otherwise continue the outstanding vertical workflows without repeatedly polishing already-working features. Each work package must name impacted modules, shared services, migration effects, test scope and acceptance evidence. Completion reporting must separate functional, integration, security, operational and production readiness. Passing isolated unit tests or a successful build is not whole-module completion. Preserve all existing work and recovery artifacts; migration, commit and push actions remain subject to backup verification, migration reconciliation and CBA gates.


The working dependency and cross-module journey map is maintained in docs/ECOSYSTEM-INTEGRATION-MATRIX-2026-11-16.md. Update that matrix whenever a module contract, dependency, data owner or end-to-end workflow changes; it is a required cross-check for module acceptance.


## Platform privacy consent implementation status — 2026-11-16
- Append-only purpose-scoped platform consent is integrated into the authenticated Profile page and uses Registry-backed resource/field definitions, owner-scoped READ/CREATE authorization, policy-version checks and transactional audit history.
- Migration 20261116071500_user_privacy_consent_events is applied; Prisma reports 64 migrations and schema up to date. Pre-migration backup is verified and its SHA-256 is recorded in the root execution checkpoint.
- Focused backend regression: 24/24 tests. Backend Nest build and frontend TypeScript/Vite production build passed. Mocked Playwright grant/revoke/history/reload journey passed 1/1. git diff --check passed.
- Live PostgreSQL authenticated-role acceptance and owner-isolation/denied-access E2E remain open. Gate 2 is not closed; verified email/mobile change challenges, provider delivery configuration, full regression and CBA remain due.
