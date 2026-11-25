#!/usr/bin/env bash
set -euo pipefail

TIMESTAMP=$(date -u +"%Y%m%dT%H%M%SZ")
OUT_DIR="/tmp/mongo-backup-${TIMESTAMP}"
ARCHIVE="/tmp/mongo-backup-${TIMESTAMP}.tar.gz"
BUCKET="${MINIO_BUCKET:-accountantcareer}"

mongodump --uri="${MONGODB_URI}" --oplog --out="${OUT_DIR}"
tar -czf "${ARCHIVE}" -C "${OUT_DIR}" .

if command -v mc >/dev/null 2>&1; then
  mc cp "${ARCHIVE}" "minio/${BUCKET}/backups/mongo-${TIMESTAMP}.tar.gz"
fi

rm -rf "${OUT_DIR}" "${ARCHIVE}"
echo "Backup completed: mongo-${TIMESTAMP}.tar.gz"
