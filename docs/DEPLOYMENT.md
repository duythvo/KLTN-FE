# Deployment Guide - Multi-Environment Containerization

> Single Docker image for each service (BE + FE) runs on **multiple servers** with **zero hard-coded URLs or secrets**. All differences = environment variables.

---

## 🏗️ Architecture Overview

```
User Request
    ↓
Reverse Proxy (trường)        ← handles HTTPS + SSL + domain
    ↓
Domain (https://your-domain.com)
    ├─ / → nginx:80 (FE React SPA)
    │       └─ /api/* → proxy to BE:8080
    └─ /api/* → BE:8080 (alternative routing)
```

---

## 📦 Docker Images

### BE Image: `duythvo/kltn-be:latest`
- **Build:** GitHub Actions (`KLTN-BE/Dockerfile`)
- **Deployment:** Dokploy
- **Port:** 8080 (app), 8081 (actuator/monitoring)
- **JVM:** 768 MB max (for school server)

### FE Image: `duythvo/kltn-fe:latest`
- **Build:** GitHub Actions (`.github/workflows/docker-fe.yml`)
- **Deployment:** Dokploy
- **Port:** 80 (nginx)
- **Config:** Injected at runtime via BACKEND_HOST

---

## 🚀 Deployment Scenarios

### **Scenario A: Server Test (Cloudflare Frontend)**

**Architecture:**
```
FE (Cloudflare)  ──HTTPS──>  https://api.rushcord.click  (BE, different domain)
                 (CORS required)
```

**Setup:**
1. **FE Build (Cloudflare Dashboard):**
   - Build command: `npm run build`
   - Env vars:
     - `VITE_API_BASE_URL=https://api.rushcord.click`
   - Deploy: Cloudflare Pages

2. **BE Deployment (Docker or Server):**
   ```bash
   docker run -d \
     -e SPRING_PROFILES_ACTIVE=prod \
     -e DB_HOST=postgres-prod \
     -e DB_USERNAME=... \
     -e DB_PASSWORD=... \
     -e REDIS_HOST=redis-prod \
     -e MINIO_ENDPOINT=http://minio-prod:9000 \
     -e MINIO_ACCESS_KEY=... \
     -e MINIO_SECRET_KEY=... \
     -e JWT_SIGNER_KEY=... \
     -e MASTER_ENCRYPTION_KEY=... \
     -e PUBLIC_APP_URL=https://api.rushcord.click \
     -e CORS_ALLOWED_ORIGINS=https://your-cloudflare-domain.com \
     -p 8080:8080 -p 8081:8081 \
     duythvo/kltn-be:latest
   ```

3. **CORS:** BE allows FE domain in `CORS_ALLOWED_ORIGINS`

---

### **Scenario B: Server Trường (Both FE+BE via Docker)**

**Architecture:**
```
Reverse Proxy (HTTPS)                    ← admin trường cấu hình
    ↓ (HTTP + X-Forwarded-Proto: https)
Domain (your-domain.com)
    ├─ / → FE (nginx:80)
    │   └─ /api/* → proxy to http://BE:8080
    └─ Reverse proxy = no CORS needed (same domain)
```

**Setup:**

1. **BE Deployment (Dokploy):**
   ```bash
   docker run -d \
     -e SPRING_PROFILES_ACTIVE=prod \
     -e DB_HOST=postgres-svc \
     -e DB_USERNAME=kltn \
     -e DB_PASSWORD=... \
     -e REDIS_HOST=redis-svc \
     -e MINIO_ENDPOINT=http://minio-svc:9000 \
     -e MINIO_ACCESS_KEY=... \
     -e MINIO_SECRET_KEY=... \
     -e JWT_SIGNER_KEY=... \
     -e MASTER_ENCRYPTION_KEY=... \
     -e PUBLIC_APP_URL=https://your-domain.com \
     -e CORS_ALLOWED_ORIGINS=https://your-domain.com \
     -p 127.0.0.1:8080:8080 \
     --network dokploy-net \
     --name kltn-be \
     duythvo/kltn-be:latest
   ```

2. **FE Deployment (Dokploy):**
   ```bash
   docker run -d \
     -e BACKEND_HOST=kltn-be \
     -p 127.0.0.1:8088:80 \
     --network dokploy-net \
     --name kltn-fe \
     duythvo/kltn-fe:latest
   ```

3. **Reverse Proxy (nginx on host, managed by admin trường):**
   ```nginx
   server {
       listen 443 ssl http2;
       server_name your-domain.com;
       ssl_certificate /path/to/cert.pem;
       ssl_certificate_key /path/to/key.pem;
       
       # FE
       location / {
           proxy_pass http://127.0.0.1:8088;
           proxy_set_header Host $host;
       }
       
       # BE (redundant if FE proxy handles it, but explicit is OK)
       # location /api/ {
       #     proxy_pass http://127.0.0.1:8080;
       #     proxy_set_header X-Forwarded-Proto https;
       # }
   }
   ```

---

## 📋 Environment Variables Checklist

### Backend Production (`SPRING_PROFILES_ACTIVE=prod`)

**Database:**
- `DB_HOST` = PostgreSQL hostname
- `DB_PORT` = 5432 (or custom)
- `DB_NAME` = database name
- `DB_USERNAME` = user
- `DB_PASSWORD` = password
- `DB_SSL_MODE` = require (or disable)

**Cache & Storage:**
- `REDIS_HOST` = Redis hostname
- `REDIS_PORT` = 6379
- `REDIS_PASSWORD` = (if auth enabled)
- `MINIO_ENDPOINT` = http://minio-host:9000
- `MINIO_ACCESS_KEY` = access key
- `MINIO_SECRET_KEY` = secret key
- `MINIO_BUCKET` = kltn-docs

**Security:**
- `JWT_SIGNER_KEY` = (generate: `openssl rand -base64 64`)
- `MASTER_ENCRYPTION_KEY` = (same as above, **NEVER CHANGE** after first use)

**URLs & CORS:**
- `PUBLIC_APP_URL` = https://your-domain.com (for emails, redirects)
- `CORS_ALLOWED_ORIGINS` = https://your-domain.com (or FE domain if different)

**Features:**
- `SWAGGER_ENABLED` = false (keep off on school server)
- `APP_TEST_TOOLS_ENABLED` = false
- `BOOTSTRAP_ADMIN_PASSWORD` = (first start only, then remove)

**Tuning:**
- `DB_HIKARI_MAX_POOL_SIZE` = 5 (RAM limit)
- `DB_HIKARI_MIN_IDLE` = 1
- `SERVER_TOMCAT_MAX_THREADS` = 50
- `MAX_FILE_SIZE` = 20MB
- `JAVA_TOOL_OPTIONS` = -XX:MaxRAMPercentage=75

**Deployment:**
- `SPRING_PROFILES_ACTIVE` = prod
- `TZ` = Asia/Ho_Chi_Minh

---

### Frontend Runtime (`Dockerfile` env)

**Docker:**
- `BACKEND_HOST` = BE service hostname (default: "backend")
- `API_BASE_URL` = (optional) override base URL for edge cases

**Build Time (Cloudflare only):**
- `VITE_API_BASE_URL` = https://api.rushcord.click

---

## 🔐 Secrets Generation

```bash
# JWT signerKey & Master encryption key (run twice, use different values)
openssl rand -base64 64

# Example output (do NOT use this, generate your own):
# r3Zq9pK2vL4xYmWj1nB6cD5fG7hT8sU9+vA2bC3dE4fG5hI6jK7lM8nO9pQ0rR1s
```

---

## ✅ Verification Checklist

### BE Container
```bash
# Health check
curl http://localhost:8080/auth/token  # 400 Bad Request is OK (no token)

# Actuator (8081, internal only)
curl http://localhost:8081/actuator/health  # {"status":"UP"}
curl http://localhost:8081/actuator/prometheus  # Prometheus metrics
```

### FE Container
```bash
# Index page
curl http://localhost:8088/  # HTML SPA

# Assets (caching headers)
curl -I http://localhost:8088/assets/app-*.js
# Cache-Control: public, immutable

# API proxy
curl -H "Authorization: Bearer bad-token" http://localhost:8088/api/auth/introspect
# Should reach BE (may 401, that's OK)
```

---

## 🚨 Troubleshooting

| Problem | Solution |
|---------|----------|
| FE can't reach BE | Check `BACKEND_HOST` env var, BE service running |
| nginx: "resolver error" | Ensure `resolver 127.0.0.11 valid=30s` in nginx.conf |
| "X-Forwarded-Proto not trusted" | BE: `server.forward-headers-strategy: framework` ✅ already set |
| PreSigned URLs not accessible | MinIO URLs use internal hostname → need streaming endpoint |

---

## 📚 Reference

- Plan: `docs/superpowers/plans/2026-11-26-multi-environment-containerization.md`
- BE Config: `KLTN-BE/src/main/resources/application-prod.yml`
- FE Config: `KLTN-FE/src/lib/api-config.ts`
- nginx: `KLTN-FE/docker/nginx.conf.template`
