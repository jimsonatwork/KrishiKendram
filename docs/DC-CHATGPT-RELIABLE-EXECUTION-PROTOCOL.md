# DC ↔ ChatGPT Reliable Execution Protocol

## Why this exists
DC remote commands have a short foreground wait window. A process-output session can disappear while a long command is still running. A returned PID means **started**, not completed. A disconnect means **unknown outcome**, never assumed success.

## Required transaction pattern
1. Give each operation a unique job ID; record start time, repo/target, source and intended output.
2. Before mutation, capture `git status -sb`, HEAD, branch, merge/rebase state and a CBA checkpoint.
3. Keep foreground inspection commands short. Run long work detached so it survives the chat/terminal session.
4. Write durable `<job-id>.log` and `<job-id>.status` files. Set status to RUNNING at start; write SUCCEEDED only after exit code 0 and verification. Write FAILED for non-zero exit. If interrupted, status remains UNKNOWN until inspected.
5. Poll the durable status/log from a fresh short DC command. Never launch a duplicate copy, archive, restore, merge or migration while the previous job's outcome is unknown.
6. Make work resumable/idempotent. For large copies, use rsync/resume or bounded chunks; compare byte sizes and verify SHA-256 at destination.
7. After mutation, capture Git state and verification evidence again. Preserve all source data and logs.

## CBA closure evidence
- Full A/B/C archives (including `.git`, hidden, ignored and untracked files) and verified all-ref bundles.
- Index/unmerged-stage evidence, database dump and globals/roles notes.
- SHA-256 verified at source and destination.
- Independent physical/offsite copy, clean-host restore drill, and documented C→B→A recovery/promotion test.
- Timestamped runbook, job logs, exit statuses and known-gap register.

## Limit
This protocol reduces ambiguity and makes interrupted work recoverable; it cannot eliminate an underlying DC/network/service outage. Destructive actions, production promotion, database restore, volume changes and offsite uploads require an explicit approval and tested recovery path.
