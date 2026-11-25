# AccountantsCareer.com

Recruitment platform for accounting professionals (Next.js frontend + NestJS API & BullMQ worker).

---

## Native Local & Server Setup (No Docker)

### 1. MongoDB (Single-Node Replica Set `rs0`)
Transactions require MongoDB running as a replica set:
```bash
brew tap mongodb/brew
brew install mongodb-community
```
Add to your `mongod.conf` (typically `/opt/homebrew/etc/mongod.conf`):
```yaml
replication:
  replSetName: rs0
```
Start MongoDB and initiate `rs0`:
```bash
brew services start mongodb-community
mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

### 2. Redis
```bash
brew install redis
brew services start redis
```

### 3. Ollama (Local AI Evaluation)
```bash
brew install ollama
brew services start ollama
ollama pull qwen3:4b
```

### 4. LiveKit (Native Video Interviews)
```bash
brew install livekit livekit-cli
livekit-server --dev --config livekit.yaml
```
Example `livekit.yaml` template (no secrets):
```yaml
port: 7880
rtc:
  tcp_port: 7881
  port_range_start: 50000
  port_range_end: 60000
  use_external_ip: false
keys:
  # Populate from LIVEKIT_API_KEY and LIVEKIT_API_SECRET in backend/.env
```
> **Production note:** Run `livekit-server` under `systemd` + the `livekit/egress` container on the **media VM only** (set `LIVEKIT_PUBLIC_URL=wss://...` and `RECORDING_ENABLED=true` when Egress is active).

### 4. Backend API & Worker (PM2)
```bash
cd backend
npm ci
npm run build
node dist/seed.js
pm2 start ecosystem.config.js
```
`backend/ecosystem.config.js` runs `accountantcareer-api` (`dist/main.js`) and `accountantcareer-worker` (`dist/worker.js`) in `fork` mode (cluster off) and loads variables from `backend/.env`.

### 5. Frontend (Next.js)
```bash
npm ci
npm run dev
```

### 6. Tests
Backend e2e tests run against `mongodb-memory-server` in `replSet` mode (no external MongoDB required):
```bash
npm --prefix backend test
npm --prefix backend run test:e2e -- --maxWorkers=2
```
