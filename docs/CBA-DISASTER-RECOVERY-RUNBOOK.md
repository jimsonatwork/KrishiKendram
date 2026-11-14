# KrishiKendram CBA — Business Continuity & Disaster Recovery Runbook

**Policy owner:** KrishiKendram project owner / CTO
**Last verified:** 2026-11-09
**Canonical project:** `/home/jj/Dev/KrishiKendram`

## 1. Core principle

CBA is a continuity and recoverability control, not merely a Git commit-and-push routine. A bad machine, disk, WSL, Docker, credential, deployment or database event must not leave the team without a recoverable application and a known path to restore it.

A recovery point is accepted only when source history, uncommitted work, configuration, database contents and deployment instructions have been preserved and their backups verified. A GitHub push alone is not a complete backup.

## 2. Repository topology and promotion order

| Copy | Path | Role | Primary remote |
|---|---|---|---|
| A | `/home/jj/Dev/KrishiKendram` | Canonical application / final accepted state | `origin` → `jimsonatwork/KrishiKendram` |
| B | `/home/jj/Dev/KrishiKendram-Integration` | Integration, regression and promotion gate | `origin` → `jimsonatwork/KrishiKendram-Integration` |
| C | `/home/jj/Dev/KrishiKendram-Development` | Active development and experimentation | `origin` → `jimsonatwork/KrishiKendram-Development` |

**Mandatory completed-work path: C → B → A.** No direct C → A promotion. B is the integration gate; A receives only verified, promoted work.

Never align repositories by blind copy, hard reset, force push or deleting a branch. Compare ancestry, branch refs, working trees and untracked files first. Preserve divergent work and resolve conflicts explicitly.

## 3. Required pre-promotion checkpoint

Before each meaningful promotion, capture all of the following:

1. Repository identity, current branch, HEAD, upstream, all remotes and remote branch hashes.
2. Full working-tree status, including staged, unstaged, untracked and ignored files.
3. Full repository archive for A, B and C, including `.git`, hidden files, ignored files, untracked files, dependencies and local configuration. Do not silently exclude `node_modules` or ignored files from the continuity archive.
4. A Git bundle for every repository using all refs, so committed branch/tag history can be recovered independently.
5. Binary working-tree and index patches for modified tracked files; record unresolved index stages for any merge conflict.
6. SHA-256 checksums for every archive, bundle, patch and database backup.
7. Verification that each archive can be listed/read and each Git bundle passes `git bundle verify`.
8. Use the repository helper `scripts/cba-backup.sh` to repeat the full snapshot, database dump, checksum and secondary-copy workflow. It must be run end-to-end and its resulting artifacts verified before it is treated as operational automation.

The snapshot must be written to a timestamped directory and copied to a separate recovery location. A second folder on the same physical disk is not an off-host backup. Keep at least one encrypted copy on separate physical media or approved offsite storage; verify that copy too.

## 4. Database and persistent-data continuity

Current known database deployment:

- Container: `krishikendram-postgres`
- Image family: PostgreSQL 17
- Database: `krishikendram`
- Persistent Docker volume: `krishikendram_postgres_data`
- Container data mount: `/var/lib/postgresql/data`
- Port: `5432`

For every release/promotion checkpoint:

1. Confirm PostgreSQL accepts connections.
2. Produce a portable custom-format logical dump with `pg_dump -Fc`.
3. Capture global roles/grants with `pg_dumpall --globals-only`.
4. Record migration inventory and key application row counts without exposing personal data.
5. Verify the dump catalog using `pg_restore --list`.
6. Restore into a newly created isolated verification database with `pg_restore --exit-on-error --no-owner --no-privileges`.
7. Compare schema/table count, migration count and representative business-table row counts between live and restored databases.
8. Remove only the temporary verification database after successful comparison. Never remove or reset the live database or Docker volume as part of a backup test.

A logical dump is portable and useful for recovery. It does not replace a separately planned physical-volume backup or an off-host copy. Never copy a live PostgreSQL data directory as if it were a consistent cold backup.

## 5. Promotion gates

A segment may move from C to B only when:

- Its scope and files are reviewed.
- Relevant tests, builds, migration checks and end-to-end acceptance pass.
- The change is committed on a named feature branch.
- The commit is pushed to the Development remote and its remote hash is verified.
- B receives the same reviewed commit through a controlled merge/fast-forward and passes integration acceptance.

B may promote to A only when:

- B's integration tests and build pass.
- The promotion is fast-forward or an explicitly reviewed merge; no force push.
- B's accepted commit hash is pushed to the Integration remote and verified.
- The exact accepted commit is promoted to A's canonical branch and pushed to the Canonical remote.
- Local and remote hashes are compared and documented.
- The execution plan, CTO Execution Bible and PMD are updated.

Do not stage an entire working tree when unrelated or unreviewed changes exist. Stage and commit logical segments only. A build passing does not make an unreviewed module complete.

## 6. Recovery sequence

If the development machine or WSL installation is lost:

1. Obtain the latest verified A/B/C archives, Git bundles, database dump, globals dump, checksums and recovery manifest from separate recovery media/offsite storage.
2. Verify SHA-256 checksums before extraction or restore.
3. Recreate the supported host/WSL environment and install the documented Docker, Node and Git toolchain versions.
4. Restore A/B/C into their canonical paths from the full archives. Use Git bundles to recover refs if a repository's Git metadata is damaged; preserve the full archives for uncommitted/ignored content.
5. Restore environment files and credentials from the approved secure secret store/backup. Never place plaintext secrets in Git or this runbook.
6. Recreate PostgreSQL 17 and the database. On a fresh cluster, do not blindly replay CREATE ROLE postgres from the globals dump: the initialized cluster already has that default role. The current globals dump contains only postgres; apply reviewed ALTER ROLE settings only if required, then restore the custom-format database dump. Do not run application migrations or seed scripts until schema/migration state has been compared with the backup.
7. Restore application services and verify API health, frontend health, database connectivity, authentication, module access and representative end-to-end journeys.
8. Compare restored migration and key business-data counts with the recovery manifest.
9. Record the recovery point, elapsed recovery time, gaps and any data loss. Do not declare recovery complete until acceptance checks pass.

## 7. Prohibited recovery shortcuts

- No `git reset --hard`, `git clean -fdx`, force push or blind branch replacement.
- No `docker system prune --volumes`, `docker compose down -v`, volume deletion or Docker factory reset.
- No WSL unregister/reset or deletion of Docker's data VHDX.
- No direct production database edits, unreviewed seed execution or destructive migration.
- No claim of backup success without checksum and archive/restore verification.

## 8. Recovery objectives and drill status

Recovery Point Objective (RPO), Recovery Time Objective (RTO), backup frequency, retention duration and approved offsite destination must be explicitly agreed and recorded by the project owner. Until then, create a fresh checkpoint before every promotion and maintain a current verified recovery set.

A same-host temporary-database restore is a logical restore test, not a full clean-machine disaster-recovery drill. The latter remains required before CBA can be called fully complete.

## 9. 2026-11-09 recovery checkpoint

Snapshot directory: `/home/jj/Dev/cto-recovery-snapshots/cba-20261109-1231`
Secondary copy: `D:\KrishiKendram\08-Recovery-Backup\CBA-20261109` (same physical disk 0 as C:; useful secondary partition copy, NOT independent media)

Observed state at checkpoint:

- A: branch `cto/gate1-platform-control-20261030`, HEAD `c119746`, 171 changed/untracked status entries; preserve all.
- B: `main`, HEAD `c119746`, clean working tree.
- C: branch `cto/ai-governed-flow-20261013-canonical-base`, HEAD `13513bb`, ahead 2 / behind 15 against `canonical/main`; unresolved conflict in `frontend/src/components/ui/VoiceAgent.tsx`. Do not promote or overwrite C until explicitly reconciled.
- A and B GitHub `main` refs both returned `c119746d360268229398ae0f20ab01adb8be7c27`. C Development `origin/main` returned `6024f3f9ead233bac272b25272cbf75b862aa6d0`; C is not aligned with A/B. The C branch has an in-progress merge: HEAD `13513bb`, MERGE_HEAD `eaca28d` (`Complete governed multi-field AI record creation and voice timestamps`); its sole unmerged path is `frontend/src/components/ui/VoiceAgent.tsx`. Do not abort or commit broadly; resolve this merge only after all three full archives and working-tree snapshots are verified.
- A/B/C Git bundles were created and passed `git bundle verify`.
- A/B/C full tar archives were created with hidden, ignored and untracked content included; final archive integrity and secondary-copy checksum verification must be recorded before declaring this snapshot complete.
- PostgreSQL accepted connections. The custom-format dump was 312,393 bytes and `pg_restore --list` returned 556 entries. A temporary restore completed with 63 public tables and 62 migrations. Representative live and restored counts matched: User 81, Farm 52, Crop 38, MarketplaceListing 1, MarketplaceOrder 0, InventoryItem 0, InventoryTransaction 0, Livestock 0. The temporary database was removed.
- A second restore was performed in a fresh PostgreSQL 17 container with network disabled and a tmpfs-only data directory (no persistent volume). The dump restored successfully; 63 public tables, 62 migrations and representative business counts matched. The temporary container was removed. This is a clean-container drill, not a clean-machine drill.
- Backup helper `scripts/cba-backup.sh` was added to A and passed `bash -n`; it has not yet been run end-to-end.
- PostgreSQL globals dump was captured. A full clean-host restore drill and independent off-host copy are still required.

## 10. Completion checklist

- [ ] A/B/C full archives verified and copied to separate recovery media.
- [ ] `scripts/cba-backup.sh` run end-to-end and a recurring schedule/owner agreed.
- [ ] A/B/C all-ref Git bundles verified and copied to separate recovery media.
- [ ] Working-tree/index patches and repository-state manifest preserved.
- [ ] Database custom dump and globals dump checksum verified on recovery media.
- [x] Database dump restored into an isolated temporary database and representative counts matched.
- [ ] Clean-host / clean-volume recovery drill completed.
- [ ] C conflict and divergence reconciled without losing work.
- [ ] C → B → A promotion chain and remote commit hashes verified.
- [ ] RPO/RTO, retention and offsite destination agreed and documented.
- [x] PMD, CTO Execution Bible and Master Blueprint reference this runbook.

**CBA is not COMPLETE until every applicable checklist item is evidenced.**

## 11. Verified checkpoint status — 2026-11-09

Verified evidence recorded for this checkpoint:
- The 18-entry SHA-256 verification record in the D: CBA folder reports all 18 entries OK; its paired status file reads PASS. Re-run verification after any artifact or manifest change.
- A/B/C full repository archives and all-ref Git bundles are present in the WSL snapshot and the D: recovery folder. Their D: file sizes match the corresponding WSL snapshot files. The D: copy remains on the same physical Disk 0 as C:.
- PostgreSQL 17 custom-format dump and globals dump are present. An isolated, network-disabled PostgreSQL 17 restore drill succeeded in a temporary container; 63 public tables and 62 migrations were present, and representative counts matched the source checkpoint. The temporary restore container was removed; the production database and persistent volume were not altered.
- The Development repository remains in an in-progress merge with one unresolved path: frontend/src/components/ui/VoiceAgent.tsx. No merge resolution, abort, commit or promotion has been performed.

Still OPEN — these are hard closure gates, not optional enhancements:
- Independent physical media or an approved encrypted offsite destination; D: is not independent protection.
- A clean-host restore drill, including configuration/secrets handling and application-level acceptance.
- C to B to A repository alignment/promotion after the Development merge and all tests are reviewed.
- End-to-end execution of the CBA backup helper, plus an agreed owner, schedule, retention, RPO and RTO.

CBA status: PARTIALLY VERIFIED — NOT COMPLETE.

## 12. Project-owner-approved local CBA scope — 2026-11-15

This section supersedes any earlier wording in this runbook that treats off-site or separate-physical-media storage as a mandatory closure gate.

- The project owner explicitly waived off-site, USB, SharePoint and separate-physical-media copies. Do not request or introduce these as prerequisites. The consolidated D: recovery folder remains the accepted secondary recovery location; its same-physical-disk exposure is a documented residual risk.
- Local CBA recovery is CLOSED for the agreed scope. Evidence recorded on 2026-11-09 includes A/B/C all-ref Git bundle verification, a 51/51 SHA-256 manifest, clean temporary A checkout reconstruction from bundle + tracked patch + untracked archive, and isolated PostgreSQL restore verification with matching representative counts.
- A clean-host/offsite recovery exercise is optional future risk reduction, not a current CBA or module-release blocker under the owner-approved scope.
- End-to-end backup-helper automation, recurring schedule, retention, RPO and RTO remain operational improvement items. They do not reopen the already accepted local recovery checkpoint.
- Code promotion remains a separate C → B → A gate. Each code increment still requires reviewed scope, tests/builds, controlled promotion and verified remote commit hashes.
- If the owner later changes the recovery scope, update this section and the acceptance checklist before introducing new storage or recovery requirements.

**Current CBA classification:** LOCAL RECOVERY CLOSED FOR THE OWNER-APPROVED SCOPE; same-disk exposure and backup automation are recorded residual risks/improvements.


## 13. Incremental source checkpoint — 2026-11-15 03:15 IST

- Base recovery point: `/home/jj/Dev/cto-recovery-snapshots/cba-20261115-postfarm` with accepted D: secondary copy at `D:\KrishiKendram\08-Recovery-Backup\CBA-20261115-postfarm`.
- Incremental A delta: `/home/jj/Dev/cto-recovery-snapshots/cba-delta-20261115-0315`.
- Verified secondary delta: `/mnt/d/KrishiKendram/08-Recovery-Backup/CBA-DELTA-20261115-0315`.
- Delta contains A branch/HEAD/status, full staged and unstaged binary patches, unmerged-index record, untracked-file manifest, and an archive of the newly created shared generic Registry field definition. SHA-256 manifest verified in both WSL and D: copies.
- B and C were unchanged during this incremental source checkpoint. No database migration or live database mutation occurred; no additional DB dump was required for this source-only delta.
- Local CBA remains CLOSED for the owner-approved scope. The D: copy shares physical Disk 0 with C:; same-disk exposure remains the documented residual risk.

### Code-promotion readiness — held for repository reconciliation

- A `/home/jj/Dev/KrishiKendram`: branch `cto/gate1-platform-control-20261030`, HEAD `c1b768cd2e0c989696fc5d600e32dfb0c6136b7d`, tracking `origin/main` at the same commit; broad staged Gate 1 package plus incremental unstaged Marketplace/Registry/docs changes.
- B `/home/jj/Dev/KrishiKendram-Integration`: clean `main` at `c1b768cd2e0c989696fc5d600e32dfb0c6136b7d`, tracking `origin/main` at the same commit.
- C `/home/jj/Dev/KrishiKendram-Development`: branch `cto/god-configuration-policy-20261115`, HEAD `c1b768cd2e0c989696fc5d600e32dfb0c6136b7d`, tracking remote `origin/main` at `6024f3f9ead233bac272b25272cbf75b862aa6d0`; separate uncommitted God Configuration subset.
- Do not merge, cherry-pick, copy, stage or commit until overlapping A/C files and the full staged A package are reconciled. C's scratch branch is not a substitute for the complete A Gate 1 package. No force push, reset or clean is permitted.
- Required next action: compare exact A/C file hashes and branch ancestry, define a single reviewed C source commit for the complete Gate 1 segment, then integrate into B and only then promote the accepted B commit to A. Preserve the current A index and working tree during reconciliation.
