# NetworkGuard AI

NetworkGuard AI is a multi-company cybersecurity monitoring app for small and medium businesses. It includes a React dashboard, a FastAPI backend, an endpoint for network agents, subscription management, and AI-assisted threat scoring.

## Structure

- `backend/` FastAPI API, SQLite database, AI model loader, and network agent.
- `frontend/` React dashboard and super-admin command center.

## Backend Setup

```powershell
cd backend
copy .env.example .env
.\venv\Scripts\pip.exe install -r requirements.txt
.\venv\Scripts\uvicorn.exe main:app --reload
```

The API runs on `http://127.0.0.1:8000`.

## Frontend Setup

```powershell
cd frontend
copy .env.example .env
npm install
npm start
```

The app runs on `http://localhost:3000`.

## Agent Setup

Set the agent company and API settings in environment variables or edit the local defaults in `backend/agent.py`.

```powershell
cd backend
$env:NETWORKGUARD_COMPANY_ID="2"
$env:NETWORKGUARD_AGENT_API_KEY="replace-with-agent-api-key"
.\venv\Scripts\python.exe agent.py
```

## Demo Accounts

- Super admin: `admin@networkguard.dz` / `admin123`
- Company admin: `manager@pme-alger.dz` / `pme123`
- Viewer: `it@elshifa.dz` / `clinic123`

Change these before any real deployment.

## Production Checklist

- Set a strong `NETWORKGUARD_SECRET_KEY`.
- Generate persistent RS256 keys and set `NETWORKGUARD_JWT_PRIVATE_KEY_FILE` and `NETWORKGUARD_JWT_PUBLIC_KEY_FILE`.
- Generate a base64-encoded 32-byte AES key and set `NETWORKGUARD_AES_GCM_KEY`.
- Run Redis locally or in your infrastructure and set `NETWORKGUARD_REDIS_URL`.
- Set a private `NETWORKGUARD_AGENT_API_KEY`.
- Prefer `NETWORKGUARD_AGENT_API_KEY_HASH` in production instead of storing the clear API key.
- Restrict `NETWORKGUARD_CORS_ORIGINS` to the real frontend domain.
- Use HTTPS in production.
- Keep `NETWORKGUARD_COOKIE_SECURE=true` outside local HTTP development.
- For mTLS Agent deployments, run `python scripts/run_mtls.py` with `NETWORKGUARD_TLS_CERT_FILE`, `NETWORKGUARD_TLS_KEY_FILE`, and `NETWORKGUARD_AGENT_CA_FILE`.
- Replace SQLite with PostgreSQL for multi-tenant production use.
- Keep `dataset/`, `venv/`, `node_modules/`, local `.env`, and local database files out of source control.
