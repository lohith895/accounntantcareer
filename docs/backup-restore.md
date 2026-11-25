# Backup & Restore Drill

## Automated Backup
Run `scripts/backup-mongo.sh` via cron daily at 01:30 IST:
```bash
30 1 * * * /opt/accountantcareer/scripts/backup-mongo.sh >> /var/log/mongo-backup.log 2>&1
```

## Restore Drill (Quarterly Verification)
1. Download the latest archive from MinIO (`mc cp minio/<bucket>/backups/<archive> /tmp/`).
2. Extract to `/tmp/restore-test`.
3. Restore to a staging replica set with `--oplogReplay`:
   ```bash
   mongorestore --uri="$STAGING_MONGODB_URI" --oplogReplay --drop /tmp/restore-test
   ```
4. Verify collection counts (`users`, `vacancies`, `applications`, `candidate_placements`, `hr_commissions`, `commission_transactions`) and confirm `nest build` / health check passes.
