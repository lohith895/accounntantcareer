# Production Deployment Guide (5-VM Topology)

Recommended 5-VM layout:
- **VM 1**: Nginx (TLS termination, `/api/v1` proxy) + Next.js (`web`)
- **VM 2**: NestJS API + BullMQ Worker (`api`, `worker`) + Redis 7
- **VM 3–5**: 3-node MongoDB 7 Replica Set (`mongo1`, `mongo2`, `mongo3`) + MinIO object storage

1. Copy `docs/env.prod.template` and populate all secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `AES_ENCRYPTION_KEY`, Razorpay, LiveKit, SMTP).
2. Place TLS certificates at `nginx/certs/fullchain.pem` and `nginx/certs/privkey.pem`.
3. Start the stack:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. Initialize the 3-node MongoDB replica set on `mongo1` and apply the append-only DB role (`scripts/mongo-init-roles.js`):
   ```bash
   docker compose -f docker-compose.prod.yml exec mongo1 mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"mongo1:27017"},{_id:1,host:"mongo2:27017"},{_id:2,host:"mongo3:27017"}]})'
   docker compose -f docker-compose.prod.yml exec -T mongo1 mongosh < scripts/mongo-init-roles.js
   ```
5. Seed defaults and Admin user:
   ```bash
   docker compose -f docker-compose.prod.yml exec api node dist/seed.js
   ```
