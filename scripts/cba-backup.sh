#!/usr/bin/env bash
set -Eeuo pipefail

# KrishiKendram CBA checkpoint utility.
# Non-destructive: never resets Git, deletes Docker volumes, or alters the live database.
# Run inside Ubuntu-26.04 WSL as jj.

ROOT="${CBA_PROJECT_ROOT:-/home/jj/Dev}"
SNAPSHOT_ROOT="${CBA_SNAPSHOT_ROOT:-$ROOT/cto-recovery-snapshots}"
STAMP="${CBA_STAMP:-$(date +%Y%m%d-%H%M%S)}"
OUT="$SNAPSHOT_ROOT/cba-$STAMP"
SECONDARY="${CBA_SECONDARY_ROOT:-/mnt/d/KrishiKendram/08-Recovery-Backup/CBA-$STAMP}"
DB_CONTAINER="${CBA_DB_CONTAINER:-krishikendram-postgres}"
DB_NAME="${CBA_DB_NAME:-krishikendram}"

REPOS=(
  "A:KrishiKendram"
  "B:KrishiKendram-Integration"
  "C:KrishiKendram-Development"
)

mkdir -p "$OUT"
chmod 700 "$OUT"
# Keep a readable execution log, but exclude the live log from SHA-256 because it is still being written.
exec > >(tee -a "$OUT/CBA-BACKUP.log") 2>&1

echo "CBA snapshot: $OUT"
echo "Started: $(date --iso-8601=seconds)"
echo "Repository root: $ROOT"
echo "Secondary destination: $SECONDARY"

{
  echo "KrishiKendram CBA repository state"
  echo "Timestamp: $STAMP"
  for item in "${REPOS[@]}"; do
    label="${item%%:*}"
    name="${item#*:}"
    repo="$ROOT/$name"
    echo
    echo "===== $label / $name ====="
    git -C "$repo" status -sb
    git -C "$repo" rev-parse HEAD
    git -C "$repo" branch --show-current
    git -C "$repo" remote -v
    git -C "$repo" diff --stat
    git -C "$repo" diff --cached --stat
    git -C "$repo" ls-files -u
  done
} > "$OUT/REPOSITORY-STATE.txt"

for item in "${REPOS[@]}"; do
  label="${item%%:*}"
  name="${item#*:}"
  repo="$ROOT/$name"
  echo "=== Backing up $label: $name ==="

  # Complete filesystem archive: .git, hidden, ignored, untracked and dependencies included.
  tar --xattrs --acls --numeric-owner -cpf "$OUT/$label-$name-full.tar" -C "$ROOT" "$name"
  tar -tf "$OUT/$label-$name-full.tar" >/dev/null
  tar -tf "$OUT/$label-$name-full.tar" | grep -F "$name/.git" >/dev/null
  echo "Full archive verified: $label"

  # Committed refs are independently recoverable from the bundle.
  git -C "$repo" bundle create "$OUT/$label-$name-all-refs.bundle" --all
  git -C "$repo" bundle verify "$OUT/$label-$name-all-refs.bundle"
  echo "Git bundle verified: $label"

  # Preserve tracked changes and merge stages; untracked/ignored files are in the full tar.
  git -C "$repo" diff --binary > "$OUT/$label-working-tree.patch"
  git -C "$repo" diff --cached --binary > "$OUT/$label-index.patch"
  git -C "$repo" diff --cc --binary > "$OUT/$label-combined-conflicts.patch"
  git -C "$repo" ls-files -u > "$OUT/$label-unmerged-index.txt"
done

echo "=== PostgreSQL checkpoint ==="
docker exec "$DB_CONTAINER" pg_isready -U postgres -d "$DB_NAME"
docker exec "$DB_CONTAINER" pg_dump -U postgres -Fc -f "/tmp/$DB_NAME-$STAMP.dump" "$DB_NAME"
docker cp "$DB_CONTAINER:/tmp/$DB_NAME-$STAMP.dump" "$OUT/$DB_NAME-$STAMP.dump"
docker exec "$DB_CONTAINER" pg_dumpall -U postgres --globals-only -f "/tmp/$DB_NAME-globals-$STAMP.sql"
docker cp "$DB_CONTAINER:/tmp/$DB_NAME-globals-$STAMP.sql" "$OUT/$DB_NAME-globals-$STAMP.sql"
docker exec "$DB_CONTAINER" pg_restore --list "/tmp/$DB_NAME-$STAMP.dump" > "$OUT/$DB_NAME-$STAMP.toc.txt"
test -s "$OUT/$DB_NAME-$STAMP.dump"
test -s "$OUT/$DB_NAME-globals-$STAMP.sql"
test -s "$OUT/$DB_NAME-$STAMP.toc.txt"
echo "Database dump, globals and restore catalog captured."

cat > "$OUT/CBA-STATUS.txt" <<EOF
Local full archives: VERIFIED
Git all-ref bundles: VERIFIED
PostgreSQL dump and globals: CAPTURED
SHA-256: PENDING
Secondary copy: PENDING
Offsite/separate physical media: NOT VERIFIED
Clean-host restore drill: NOT PERFORMED by this script
CBA overall: OPEN
EOF

make_checksums() {
  local folder="$1"
  (
    cd "$folder"
    find . -maxdepth 1 -type f ! -name SHA256SUMS ! -name CBA-BACKUP.log -printf '%f\0' |
      sort -z |
      xargs -0 sha256sum > SHA256SUMS
    sha256sum -c SHA256SUMS
  )
}

make_checksums "$OUT"
mkdir -p "$SECONDARY"
cp -a "$OUT/." "$SECONDARY/"
(
  cd "$SECONDARY"
  sha256sum -c SHA256SUMS
)

cat > "$OUT/CBA-STATUS.txt" <<EOF
Local full archives: VERIFIED
Git all-ref bundles: VERIFIED
PostgreSQL dump and globals: CAPTURED
SHA-256: VERIFIED in local snapshot and secondary copy
Secondary copy: VERIFIED at $SECONDARY
Offsite/separate physical media: NOT VERIFIED by this script
Clean-host restore drill: NOT PERFORMED by this script
CBA overall: OPEN until offsite copy, clean-host drill and C-to-B-to-A promotion evidence are complete
EOF

make_checksums "$OUT"
cp -f "$OUT/CBA-STATUS.txt" "$OUT/SHA256SUMS" "$SECONDARY/"
(
  cd "$SECONDARY"
  sha256sum -c SHA256SUMS
)

chmod 600 "$OUT"/*
echo "Finished: $(date --iso-8601=seconds)"
echo "CBA checkpoint artifacts: $OUT"
echo "IMPORTANT: A second partition on the same physical disk is not offsite protection."
