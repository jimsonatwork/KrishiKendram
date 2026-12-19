# KrishiKendram ecosystem integration matrix — 2026-11-16

## Purpose and status
This matrix makes module dependencies visible before implementation or completion claims. It is a working integration contract map derived from the canonical module roadmap, Registry ownership rules and current Gate 2 work. It is not a claim that every integration is implemented. Each row must be reconciled against the live Registry resources/capabilities, routes, service APIs, migrations and tests as its work package is executed.

## Shared platform dependencies

| Shared capability | Owns / source of truth | Must integrate with | Required cross-cutting checks |
|---|---|---|---|
| Platform foundation / runtime | configuration, database, API/runtime health, migration lifecycle | every module | safe config, migrations, backups, health, rollback, observability |
| Identity, Users, Profiles, Organizations | person identity, verified contact identifiers, profile and organization membership | every module; Marketplace buyer/seller/provider; Farms; Admin; AI context | owner isolation, contact verification, organization scope, account status, history |
| Authentication / Sessions | credentials, login, refresh rotation, session lifecycle and recovery | every authenticated module and external notification channels | session revocation, recovery, lockout, verified identifiers, audit |
| Registry / Field Policy | canonical module/resource/field/enum/validation/capability/dependency contracts | every domain and generated UI | no duplicate validators, versioned contracts, module lifecycle and dependency checks |
| Authorization | role, scope, resource/action and owner decisions | every API, UI action and cross-module call | fail closed, tenant/owner boundaries, disabled-module writes blocked |
| Admin / Super Admin / God Mode | module lifecycle, feature switches, governance, approval and policy configuration | Registry and all governed modules | reason capture, audit/versioning, dependency safety, preserve reads/history |
| Audit / History / Provenance / Evidence | actor-attributed events, temporal record history, source/confidence/corrections and evidence | every domain and cross-module workflow | transactional writes, immutable events where required, no orphan history, retention |
| Privacy / Consent | purpose-specific grant/revoke and policy version | AI context, cross-module data sharing, analytics, promotions, messaging and integrations | purpose separation, version re-consent, owner-scoped history, withdrawal enforcement |
| Notifications / Messaging | in-app alerts, conversations and provider delivery | Auth, Users, Marketplace, Inventory, Finance, Farms, Livestock, AI, Admin | recipient consent, deduplication, delivery state, rate limits, abuse and audit |
| Search / Discovery | indexed, permission-filtered searchable records | Shop, Marketplace, providers, services, reports and Knowledge | authorization before indexing/results, lifecycle filtering, consent-aware personalization |
| Media / Documents | upload ownership, metadata, safe previews, external references and evidence | Farms, Records, Crops, Livestock, Marketplace, disputes, AI Intake | content/type/size validation, signed access, retention, privacy and malware controls |
| External Integrations / Events | versioned adapters, outbox, retries, idempotency and delivery telemetry | payments, SMS/email, logistics, labs, veterinary, government and communication providers | allowlisted providers, explicit consent, secret handling, retry/dead-letter, no false success |
| Production / Operations | backups, restore, monitoring, secrets, deployment and incident response | every service and migration | restore-tested backup, migration compatibility, alerting, rollback and release gates |

## Domain ownership and dependency matrix

| Domain / workspace | Owns | Required integrations / consumers |
|---|---|---|
| Farms | farm identity, location, ownership and lifecycle | Farm Assets, Farm Records, Crops, Livestock, AI Intake, Reports, Marketplace context and eligibility |
| Farm Assets / Equipment / Resources | asset identity, custody, movement, leases, split/merge and lineage | Farms, Inventory where stocked items are involved, Marketplace rentals/bookings, Finance fee/settlement references, Audit/History |
| Farm Records | append-only operational observations and farm activity | Farms, Crops, Livestock, AI Intake, Media evidence, Reports, Notifications |
| Crops / Crop Lifecycle | crop/season/variety/stage/harvest state | Farms, AI Intake, Inventory inputs, Marketplace produce/seed offers, Reports, Notifications |
| AI Intake / Guided Capture | source-language capture, normalization, confidence, review and confirmed action proposals | AI Platform, Registry/Field Policy, Authorization, Farms/Crops/Livestock, Media, History/Provenance, Notifications |
| Livestock / Veterinary | animal/herd identity, health, breeding and production events | Farms, Inventory/feed/medicine, Marketplace services/animals, Media evidence, Notifications, Reports |
| Inventory | stock, units, lots, movements, reservations, returns and valuation | Marketplace/Shop availability and reservations, Finance valuation/COGS, Farms/Livestock consumption, Logistics, Reports |
| Finance / Accounting | financial records, immutable ledger, fees, tax calculation, settlement and reconciliation | Marketplace/Shop orders, Inventory valuation, payment providers, Reports, Audit; live money movement remains gated |
| Marketplace provider workspace | listings, provider onboarding, Q&A, RFQs, offers, negotiation, orders/requests, trust and disputes | Users/Organizations, Shop, Inventory, Finance, Context/Eligibility, Messaging, Media, Notifications, Consent, Audit/History |
| Shop storefront | shopper-first catalog, filters, comparison, cart and purchase intent | Marketplace listings, Search, Media, seller trust, Inventory availability, Finance quotes/fees, Notifications |
| Context / Eligibility | Registry-driven progressive questions and action prerequisites | Users/Profile, consent, Farms/Crops/Livestock, Inventory, Marketplace typed workflows |
| Reports / Analytics | authorized cross-domain read-only aggregates and exports | all domains, Audit/History, Search; Analytics consent where applicable |
| Knowledge / Education | curated learning content, courses and progress | Search, AI assistance, Marketplace provider listings, Media, Notifications; later priority |
| Additional Agri domains | soil, water, weather, subsidies, SHGs, logistics and community records | Farms, Crops, Livestock, Inventory, Marketplace, Reports, Search and external adapters |

## Mandatory end-to-end integration journeys

1. **Onboarding to farm operations:** registration → contact verification → profile/organization → role and owner authorization → farm → assets/records → crops/livestock → AI-assisted intake → Registry validation → user confirmation → domain transaction + audit/history/provenance → notifications.
2. **Farm-input purchase:** Shop discovery → Marketplace listing/provider → Context/Eligibility → buyer profile and purpose consent → Inventory availability/reservation → Finance quote/tax/fee calculation → typed order/request → messaging/notifications → fulfilment/return/dispute → Finance reconciliation and reports. Payment capture/payout remains disabled until provider, security, legal/accounting and real-role gates pass.
3. **Equipment rental / service booking:** Marketplace typed rental/booking → Farm Asset availability and custody → Context/Eligibility → quote/deposit/fee references in Finance → provider/buyer messaging → booking lifecycle → asset return/condition evidence → audit/history.
4. **Crop or livestock activity:** farm ownership → crop/livestock state → AI Intake or manual record → Registry/Field Policy → media/evidence → immutable operational record → inventory consumption where relevant → reminder/notification → reports.
5. **Privacy and AI context:** user purpose-specific consent → authorization before context retrieval → only relevant permitted facts enter AI context → confirmed actions go through domain service/Registry → original language and normalized values plus confidence/provenance retained → revoke immediately blocks future use; existing history remains.
6. **Module disable / dependency change:** Admin configuration → Registry dependency validation → route/menu visibility → backend mutation denial → existing records/history remain readable → notifications and dependent workflows explain unavailability → audit and rollback evidence.
7. **Contact change and account recovery:** authenticated owner requests new email/mobile → uniqueness and policy validation → hashed, expiring, single-use challenge and rate limits → delivery through configured provider → challenge confirmation → transactional identifier update and audit → old identifier remains active until success → recovery/login/session flows use only the newly verified identifier.

## Execution and completion rules
- For each work package, list the rows and journeys it affects before changing code.
- Validate canonical Registry definitions, service/API ownership, authorization, consent, transactions, audit/history, migrations, routes/UI, tests and runtime together.
- Cross-module tests must include both successful journeys and denied/disabled/expired/duplicate/revoked cases.
- Distinguish mocked browser acceptance from live PostgreSQL authenticated-role acceptance.
- Do not duplicate domain data or write another module's tables directly; call its authorized service contract or a versioned event.
- A module's status is the lowest applicable gate across its functional, integration, security and operational acceptance, not the average of its screens or unit tests.
