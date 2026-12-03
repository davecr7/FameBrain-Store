# Famebrain Store API

The API persists products, customer orders, and admin sessions in MongoDB. Configure a MongoDB replica set; checkout uses a transaction so stock is only deducted when the entire order is saved.

## Setup

Requirements: Node.js 20+ and MongoDB running as a replica set. For a local MongoDB instance, start it with `--replSet rs0`, then initialize the replica set once with `mongosh --eval "rs.initiate()"`.

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to your replica-set connection string and generate a unique `SESSION_SECRET` of at least 32 characters.
3. Before the database has an admin, set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 14 characters. These bootstrap credentials are hashed and only used to create the first admin. Do not commit `.env`.
4. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` to enable password reset emails. Password reset is unavailable until SMTP is configured.
5. Install and start the API from the `backend` directory:

   ```sh
   npm install
   npm run dev
   ```

On an empty database, the API creates the bootstrap admin and inserts the initial catalog. Later changes to the bootstrap environment variables do not change an existing admin password.

## Frontend

The Vite development server proxies `/api` requests to `http://127.0.0.1:3001`. `CLIENT_ORIGIN` is a comma-separated allowlist of exact origins; the sample allows both common local Vite addresses. In production, restrict it to the deployed frontend origin.

For end-to-end local development, run `npm ci` and then `npm run dev` from the `famebrain-e-commerce` directory. This starts the API on port 3001 and the storefront on port 5173; the API still reads its configuration from `backend/.env`.

## Vercel deployment

The backend can be deployed as its own Vercel project. When importing the repository, set **Root Directory** to `famebrain-e-commerce/backend`. Vercel discovers `api/[...path].js` as the API function; the existing `src/server.js` remains the local Node server entry point.

Configure these Vercel environment variables:

- `MONGODB_URI` — Atlas connection string; allow the deployment's outbound connections in Atlas Network Access.
- `SESSION_SECRET` — unique random value of at least 32 characters.
- `CLIENT_ORIGIN` — exact HTTPS frontend origin, without a trailing slash. Set this once the frontend's production URL is known.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` — required only when bootstrapping the first admin in a new database.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, and optionally `SMTP_USER`/`SMTP_PASSWORD` — required for password-reset email.
- `NODE_ENV=production`.

After deployment, verify `https://<backend-domain>/api/health`. Keep secrets in Vercel's Environment Variables, not in `vercel.json` or committed `.env` files. For the later frontend deployment, proxy `/api` requests through the frontend's Vercel domain to this backend so session cookies remain same-site; then set `CLIENT_ORIGIN` to the frontend's exact production URL.

The repository root also contains a combined frontend-plus-function Vercel configuration. For a backend-first deployment, use the backend subdirectory as the Vercel project root rather than the repository or application root.

## API overview

- `GET /api/products` — public catalog
- `POST /api/orders` — place an order; prices and stock are verified by the server
- `GET /api/admin/session`, `POST /api/admin/login`, `POST /api/admin/logout` — admin session
- `POST`, `PUT`, `DELETE /api/admin/products[/:id]` — admin product management
- `GET /api/orders/admin` — admin order list
- `/api/account/*` — customer registration, login, profile, addresses, cart, wishlist, avatar, and password reset

## Testing with Postman

Set `baseUrl` to `http://localhost:3001` (or your API host). For every state-changing request, add an `Origin` header whose value exactly matches one entry in `CLIENT_ORIGIN`, for example `http://localhost:5173`. This is intentional CSRF protection; do not disable it for Postman. Use `Content-Type: application/json` with JSON request bodies. Postman’s cookie jar should retain the session cookie after admin or customer login and send it on subsequent requests. Log in before testing protected routes.

Admin and customer sessions use HttpOnly, SameSite cookies stored in MongoDB. Mutating browser requests require an allowed same-origin header. Global and route-specific rate limits use MongoDB-backed counters shared across serverless instances. Production deployments must use HTTPS, set `NODE_ENV=production`, and configure `CLIENT_ORIGIN`.
