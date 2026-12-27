# MindMirror backend services

The account backend is split into four independently deployable Spring Boot applications:

- `api-gateway` on port `8084` routes `/api/auth/**`, `/api/user/**`, and `/api/data/**`.
- `auth-service` on port `8081` owns registration, login, password hashes, and signed bearer tokens.
- `user-service` on port `8082` owns account profiles.
- `data-service` on port `8083` owns the per-user application data document and guest migrations.

All three domain services use the same MySQL database and must share `MINDMIRROR_TOKEN_SECRET`. Database settings are read from `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`; the checked-in defaults are for local development only.

The gateway exposes the frontend-facing contract:

- `POST /api/auth/register` and `POST /api/auth/login` return a bearer token and user profile.
- `GET /api/user/me` and `PUT /api/user/me` read and update the authenticated profile.
- `GET /api/data`, `PUT /api/data`, and `POST /api/data/migrate` load, save, and migrate the authenticated user’s application data.

The browser sends the returned token as `Authorization: Bearer <token>` for profile and data requests.

From each service directory, run `mvnw.cmd spring-boot:run` (or `./mvnw spring-boot:run` on macOS/Linux). Start MySQL first, then the domain services, then the gateway.

## One-command local stack

Docker Compose starts MySQL, all four backend services, and an Nginx frontend:

```bash
docker compose up --build
```

Open `http://localhost:8080`. The frontend automatically uses the gateway at `http://localhost:8084/api`. The Compose database uses development-only credentials; set `MINDMIRROR_TOKEN_SECRET` before using this stack outside local development.

The static frontend uses `http://localhost:8084/api` automatically when opened from `localhost` or a local file. For a deployed frontend, set `window.MINDMIRROR_API_BASE` before `src/shared/storage.js` loads, for example:

```html
<script>window.MINDMIRROR_API_BASE = "https://api.example.com/api";</script>
```
