# Fullstack Bun Starter

A fullstack starter project with a React + Vite single-page app, a Hono API, Postgres through Drizzle, Valkey/Redis rate limiting, and optional S3-compatible storage. The API serves the built SPA in production.

## Quick start

You need Bun 1.5 and Docker with Compose v2 (`--wait`).

```sh
 cp .env.example .env
 bun install
 docker compose up -d --wait
 bun run db:migrate
 bun run db:seed
 bun run dev
```

Open http://localhost:3000. Vite forwards `/api` to the API. The API also answers http://localhost:3100/api/health and http://localhost:3100/api/ready.

The seed command creates the admin user from `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`. Set both in `.env` before you run it. The example values are for local development only.

Compose runs Postgres on `127.0.0.1:5432`, Valkey on `127.0.0.1:6379`, and S3Mock on `127.0.0.1:9090`. S3Mock creates `S3_BUCKET` at startup. To use other host ports, set `POSTGRES_PORT`, `REDIS_PORT`, or `S3_PORT` and update the matching `DATABASE_URL`, `REDIS_URL`, or `S3_ENDPOINT`.

The API requires `DATABASE_URL`, `REDIS_URL`, and `AUTH_JWT_SECRET` and does not start without them. Set `AUTH_JWT_SECRET` to at least 32 random characters. Vite, the API, and the preview script load the root `.env`. If you change `POSTGRES_USER`, `POSTGRES_PASSWORD`, or `POSTGRES_DB`, update `DATABASE_URL`. If you change `API_PORT`, update `API_INTERNAL_URL`. Defaults are `WEB_PORT=3000` and `API_PORT=3100`. Use URL-safe credentials, or percent-encode them in the URL.

The example database and S3 credentials are for local development only. S3Mock accepts any credentials.

Run one app with `bun run dev:api` or `bun run dev:web`. Run `bun run preview` to test the production path locally. It builds the SPA and serves it with the API at http://localhost:3100. It needs the Compose services.

## Layout

- `apps/web` (`@starter/web`): Core frontend with React, Vite, React Router, and TanStack Query. The build output is static files in `apps/web/dist`.
- `apps/api` (`@starter/api`): Core backend API. It serves the built SPA when you set `WEB_DIST_DIR`. Only this package imports the database package or the S3 client. The `auth` module is the full domain and use-case example.
- `packages/shared` (`@starter/shared/<name>`): Client-safe contracts shared by the web and API. `@starter/shared/auth` contains the auth and RBAC schemas. `@starter/shared/health` contains the health and readiness schemas.
- `packages/db` (`@starter/db`): Drizzle schema, Bun SQL connection, seed script, and migration tooling.

## Business-first development

Application features live in `apps/api/src/module/<name>/` and `apps/web/src/module/<name>/`. The `health` API and `status` screen show a small slice. The `auth` module shows the full pattern: rich models in `domain/`, one operation per file in `features/`, thin routes, mappers, an explicit transaction owner, and a web module. `bun run lint` checks module entrypoints, declared dependencies, browser/server import direction, and inward domain layering.

JSON responses use the shared envelope from `@starter/shared/http`: `{ success, statusCode, message, data? }` for success and `{ success: false, statusCode, message, errors? }` for failures. The `health` and `ready` endpoints follow it, and the `status` queries parse it.

The web console follows [DESIGN.md](DESIGN.md). The design uses dense tables, white surfaces, hairline borders, and one blue accent. It uses Tailwind CSS 4 and Lucide icons.

Read [ARCHITECTURE.md](ARCHITECTURE.md) before adding a feature or changing module interactions. It covers placement, use cases, domain models, mappers, public operations, transactions, and the feature-development checklist. Coding agents start at [AGENTS.md](AGENTS.md); [CLAUDE.md](CLAUDE.md) links to the same guidance.

## Authentication and RBAC

The `auth` module uses token-based access control.

- The access token is a signed JWT. It expires after 15 minutes. It carries only the user ID.
- The refresh token is an opaque random value. It expires after 7 days. The database stores only its SHA-256 hash.
- Refresh rotates the token. The old token is revoked in the same transaction.
- The browser keeps the refresh token in an HttpOnly cookie. The access token stays in memory.
- A user has roles. A role has permissions. Each request reads the current roles and permissions from the database.
- The `admin` and `member` roles are system roles. You can change their permissions. You cannot rename or delete them.
- The last admin cannot lose the admin role.

Endpoints:

| Method | Path                              | Permission          |
| ------ | --------------------------------- | ------------------- |
| POST   | `/api/auth/login`                 | Public              |
| POST   | `/api/auth/refresh`               | Refresh token       |
| POST   | `/api/auth/logout`                | Refresh token       |
| GET    | `/api/auth/me`                    | Authenticated       |
| GET    | `/api/auth/permissions`           | `auth.roles.read`   |
| GET    | `/api/auth/roles`                 | `auth.roles.read`   |
| POST   | `/api/auth/roles`                 | `auth.roles.manage` |
| PATCH  | `/api/auth/roles/:id`             | `auth.roles.manage` |
| DELETE | `/api/auth/roles/:id`             | `auth.roles.manage` |
| PUT    | `/api/auth/roles/:id/permissions` | `auth.roles.manage` |
| GET    | `/api/auth/users`                 | `auth.users.read`   |
| POST   | `/api/auth/users`                 | `auth.users.manage` |
| PUT    | `/api/auth/users/:id/roles`       | `auth.users.manage` |

Required environment:

| Variable              | Purpose                                                   |
| --------------------- | --------------------------------------------------------- |
| `AUTH_JWT_SECRET`     | Signs access tokens. Use at least 32 random characters.   |
| `AUTH_COOKIE_SECURE`  | Set to `true` behind HTTPS.                               |
| `SEED_ADMIN_EMAIL`    | Email for the first admin.                                |
| `SEED_ADMIN_PASSWORD` | Password for the first admin. Use at least 12 characters. |

The web console uses Tailwind CSS 4 and Lucide icons. Open `/login` to sign in.

## Rate limiting

Requests use a fixed window per client address. The default is 60 requests per 60 seconds. Set `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_SECONDS` to change it. `/api/health` and `/api/ready` are never limited.

- An exhausted client receives `429` with `{"success":false,"statusCode":429,"message":"Too many requests"}` and `Retry-After` in seconds.
- If Valkey is unavailable, limited requests receive `503` with `{"success":false,"statusCode":503,"message":"Service unavailable"}`. The API does not bypass the limit.
- SPA documents and static assets are not limited.

The limiter uses the direct connection address. It ignores `X-Forwarded-For` unless the peer matches `TRUSTED_PROXIES`, a comma-separated list of IPv4/IPv6 addresses or CIDR blocks. With a trusted peer, the API uses the rightmost header address that is not a trusted proxy. Set `TRUSTED_PROXIES` before you deploy behind a TLS proxy. A mismatch makes all clients share the proxy address.

## Object storage

`apps/api/src/lib/storage.ts` provides a server-only adapter with `upload`, `download`, `remove`, and `copy` over an S3-compatible endpoint.

## SPA serving

In production the API serves the Vite build from `WEB_DIST_DIR`. HTML has `Cache-Control: no-store`. Hashed files under `/assets/*` have `public, max-age=31536000, immutable`. A missing asset returns JSON `404`. Other GET and HEAD paths receive `index.html` for React Router. In development Vite serves the SPA.

## Schema and migrations

The `auth` module has six tables in one committed migration. Apply it, then seed the permission catalog, the system roles, and the first admin:

```sh
bun run db:migrate
bun run db:seed
```

The seed is safe to run again. It does not reset role permissions or user roles.

Define each module's tables in `packages/db/src/schema/<name>.ts` and re-export them from `packages/db/src/schema.ts`. Then generate and review the SQL:

```sh
bun run db:generate -- --name=<what_it_does>
bun run db:migrate
```

Give every migration an explicit name that states what it does. Do not commit the random name that Drizzle generates.

Commit the generated files. Applying migrations needs `DATABASE_URL` and a reachable database. Take a backup before you change a database with valuable data. Migrations are an explicit step, not part of startup or image builds.

## Quality commands

```sh
bun run quality
```

`bun run quality` runs `format:check`, `lint`, `typecheck`, `test`, and `build`, in that order. It uses Bun's built-in tools: `bun fmt`, `bun lint`, `bun check`, and `bun test`. CI runs the same commands with Bun 1.5 and installs with `bun install --frozen-lockfile`. `bun run format` applies formatting. `bun run lint:fix` applies lint fixes and formatting. `bun install` also installs the pre-commit hook. The hook runs `bun lint --staged --fix` and `bun fmt --staged`, then stages the fixes. Commit `bun.lock` after an intentional dependency change. The test suite does not need Postgres, Valkey, or S3Mock.

## Production Compose

`compose.production.yaml` is a separate stack with Postgres 19, Valkey 9, and a non-root Bun API. The API image builds the SPA in a separate stage and copies only the Vite output into the runtime image. One Bun process serves `/api/*` and the SPA.

Supply a long, random, URL-safe database password and an auth secret. This command does not read the development `.env`:

```sh
POSTGRES_PASSWORD='<your-long-random-URL-safe-password>' \
AUTH_JWT_SECRET='<your-random-auth-secret-with-32-or-more-characters>' \
  docker compose --env-file /dev/null -f compose.production.yaml up -d --build --wait
```

Production refuses to start without `POSTGRES_PASSWORD` and `AUTH_JWT_SECRET`. `POSTGRES_USER` and `POSTGRES_DB` default to `starter`. Keep these values stable for an existing volume. Do not commit secrets or bake `.env` into images.

Apply the database migration and seed the first admin:

```sh
docker compose --env-file /dev/null -f compose.production.yaml exec api bun run --cwd packages/db migrate
docker compose --env-file /dev/null -f compose.production.yaml exec \
  -e SEED_ADMIN_EMAIL='<admin email>' \
  -e SEED_ADMIN_PASSWORD='<admin password with 12 or more characters>' \
  api bun run --cwd packages/db seed
```

Set `AUTH_COOKIE_SECURE=true` when a TLS proxy handles HTTPS. The included stack serves plain HTTP, so its default is `false`.

Open http://localhost:8080. Only the API publishes a host port, bound to loopback. Set `PROXY_PORT` to change it. `TRUSTED_PROXIES` must name your TLS proxy if it forwards `X-Forwarded-For`.

Both stacks use `postgres:19-alpine` with a `postgres18_data` volume at `/var/lib/postgresql`.

This stack serves plain HTTP for a local production-like deployment. A public deployment needs a TLS reverse proxy and explicit network exposure. Cloud provisioning, TLS automation, backups, and monitoring are not included. Public status endpoints are not access control for future routes.

## Data and shutdown

Local and production Compose use different project names and separate Postgres volumes. Local Compose also keeps S3Mock data in `s3mock_data`. Valkey is not persisted because rate-limit counters are disposable. Local objects survive `docker compose down`.

`docker compose down` stops a stack without deleting volumes. To stop production and keep its volume, use the same environment values:

```sh
POSTGRES_PASSWORD='<your-existing-production-password>' \
  docker compose --env-file /dev/null -f compose.production.yaml down
```

Never add `--volumes` or `-v` unless you intend to delete database and object data. A volume is not a backup. Maintain and test independent Postgres and object-storage backups. Postgres initialization variables only apply to an empty data directory. Changing a password or database name in `.env` does not change an initialized database.

## License

MIT. See [LICENSE](LICENSE).
