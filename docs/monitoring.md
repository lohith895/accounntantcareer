# Monitoring, Log Shipping & Uptime Alerts

- **Health Checks**:
  - API: `GET /api/v1/health` (checks MongoDB & Redis readiness).
  - Container healthchecks are configured in `docker-compose.prod.yml` for `mongo1`, `redis`, and `api`.
- **Log Shipping**:
  - Containers use Docker `json-file` logging with rotation (`max-size: 50m`, `max-file: 10`). Ship `/var/lib/docker/containers/*/*-json.log` via Vector or Fluent Bit to Loki/CloudWatch.
- **Uptime Alerts**:
  - Configure UptimeRobot / BetterStack to probe `https://<domain>/api/v1/health` every 60s and alert on 2 consecutive non-200 responses.
