# Deploying

The frontend is a static SPA (Netlify). The backend is a Spring Boot jar, so it needs a host that runs Java or Docker (for example Render, Railway or Fly.io). Netlify cannot run it.

## 1. Backend (Docker host)

Build context: `backend/`, Dockerfile: `backend/Dockerfile`. Environment variables:

| Variable | Value |
|---|---|
| `JWT_SECRET` | a random string of at least 32 bytes |
| `CORS_ORIGINS` | your Netlify origin, e.g. `https://your-site.netlify.app` (no trailing slash) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seeds the first admin |
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | a managed PostgreSQL, e.g. `jdbc:postgresql://host:5432/db` |

Without `DATABASE_URL` the app uses a file-backed H2 database. On hosts with an ephemeral disk that data is lost on every redeploy, so use PostgreSQL for a live demo. Check `GET <backend-url>/api/health`.

## 2. Frontend (Netlify)

Import the repo and set the Base directory to `frontend`. `frontend/netlify.toml` then sets the build command, publish directory and the SPA redirect (`frontend/public/_redirects` repeats the redirect). Add one environment variable before building:

`VITE_API_BASE_URL=https://<your-backend-host>` (no trailing slash)

Then redeploy and add the Netlify URL to the backend's `CORS_ORIGINS`.

## 3. Sample data

```bash
API_URL=https://<your-backend-host> ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/seed-sample-data.mjs
```

Not verified: these deployment files have not been run against a real Netlify or Docker host.
