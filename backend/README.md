# AccountantsCareer API (NestJS + BullMQ)

## Native Setup (No Docker)

1. **MongoDB (`rs0` single-node replica set)**:
   ```bash
   brew tap mongodb/brew
   brew install mongodb-community
   # Ensure replication.replSetName: rs0 in mongod.conf, then:
   brew services start mongodb-community
   mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
   ```

2. **Redis**:
   ```bash
   brew install redis
   brew services start redis
   ```

3. **Ollama**:
   ```bash
   brew install ollama
   brew services start ollama
   ollama pull qwen3:4b
   ```

4. **LiveKit (Native Video)**:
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
   ```
   > **Production note:** Run `livekit-server` under `systemd` + the `livekit/egress` container on the **media VM only**.

4. **Build, Seed & Run with PM2**:
   ```bash
   npm ci
   npm run build
   node dist/seed.js
   pm2 start ecosystem.config.js
   ```
   `ecosystem.config.js` starts `accountantcareer-api` and `accountantcareer-worker` in `fork` mode (cluster off) with env loaded from `.env`.

5. **Tests** (`mongodb-memory-server` in `replSet` mode):
   ```bash
   npm run lint
   npm test
   npm run test:e2e -- --maxWorkers=2
   ```
