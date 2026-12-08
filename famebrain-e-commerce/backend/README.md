# Famebrain Store API

This directory contains the Express API for the Famebrain Store application. For an application overview and quick local setup, see the [project README](../README.md).

The API persists products, customer orders, and admin sessions in MongoDB. Configure a MongoDB replica set; checkout uses a transaction so stock is only deducted when the entire order is saved.

## Setup

Requirements: Node.js 20+ and MongoDB running as a replica set. For a local MongoDB instance, start it with `--replSet rs0`, then initialize the replica set once with `mongosh --eval "rs.initiate()"`.

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to your replica-set connection string and generate a unique `SESSION_SECRET` of at least 32 characters.
3. Before the database has an admin, set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` of at least 14 characters. These bootstrap credentials are hashed and only used to create the first admin. Do not commit `.env`.
4. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` to enable password reset emails. Password reset is unavailable until SMTP is configured.
5. To enable Google sign-in, create a Google OAuth client and set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` in the backend environment. The callback URL must use the frontend origin and end in `/api/account/oauth/google/callback`; add that origin to `CLIENT_ORIGIN`. Keep the client secret on the server and never expose it in frontend variables.
6. Install and start the API from the `backend` directory:

   ```sh
   npm install
   npm run dev
   ```

On an empty database, the API creates the bootstrap admin and inserts the initial catalog. Later changes to the bootstrap environment variables do not change an existing admin password.

### Google OAuth setup

1. In Google Cloud Console, create or select a project and configure the OAuth consent screen. Add test users if the app remains in testing mode.
2. Create an OAuth client ID with application type **Web application**.
3. Add authorized redirect URIs for each environment:
   - Local: `http://127.0.0.1:5173/api/account/oauth/google/callback`
   - Production: `https://<your-vercel-domain>/api/account/oauth/google/callback`
4. Put the client ID and secret in the backend environment as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Set `GOOGLE_CALLBACK_URL` to the exact redirect URI for that environment. Set `CLIENT_ORIGIN` to include the callback URI's origin.
5. In production, the callback must go through the Vercel `/api` rewrite to Render, not directly to the Render hostname. This keeps the OAuth state session cookie on the frontend origin.

Google identity tokens are verified on the backend, including the signature, audience, nonce, and verified email claim. A verified Google email is linked to an existing account with the same email; new Google users receive an account without a password. They can set one later through the existing password-reset flow.

## Frontend

The Vite development server proxies `/api` requests to `http://127.0.0.1:3001`. `CLIENT_ORIGIN` is a comma-separated allowlist of exact origins; the sample allows both common local Vite addresses. In production, restrict it to the deployed frontend origin.

For end-to-end local development, run `npm ci` and then `npm run dev` from the `famebrain-e-commerce` directory. This starts the API on port 3001 and the storefront on port 5173; the API still reads its configuration from `backend/.env`.

## Deploying to Render and Vercel

Render is a good fit for the long-running Express API, while Vercel can serve the built Vite frontend. Keep API calls on the frontend's `/api` path by proxying them through Vercel to Render. This keeps the browser's session cookie same-site and lets the existing `SameSite=Lax` cookie and origin checks work without changing application code.

1. Create a MongoDB Atlas database using a replica-set deployment. Add Render's outbound IPs to Atlas Network Access, or use Atlas's broader network access option only if you understand the trade-off.
2. In Render, create a **Web Service** from this repository. Set **Root Directory** to `famebrain-e-commerce/backend`, **Build Command** to `npm install`, and **Start Command** to `npm start`.
3. Add Render environment variables:
   - `NODE_ENV=production`
   - `NODE_VERSION=22.x`
   - `MONGODB_URI` — the Atlas connection string
   - `SESSION_SECRET` — a unique random value with at least 32 characters
   - `CLIENT_ORIGIN` — the final Vercel frontend origin, with no trailing slash
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` — required for the first startup when the database has no admin; use a unique password of at least 14 characters
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, and `SMTP_FROM`, plus `SMTP_USER` and `SMTP_PASSWORD` if required by the mail provider
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` to enable Google sign-in; use the Vercel frontend origin for the callback and include that origin in `CLIENT_ORIGIN`
4. Set Render's health check path to `/api/health`, deploy, and confirm `https://<render-service>.onrender.com/api/health` returns `{"status":"ok"}`. Once the first admin is created, remove `ADMIN_PASSWORD` from the service environment.
5. In Vercel, import the repository with the project root set to `famebrain-e-commerce/frontend`. Set the build command to `npm run build` and the output directory to `dist`. Using the frontend directory as the project root keeps the separate root-level Vercel API function out of this deployment.
6. After Render gives you the service URL, add `frontend/vercel.json` to proxy API traffic through Vercel:

   ```json
   {
     "rewrites": [
       {
         "source": "/api/:path*",
         "destination": "https://<render-service>.onrender.com/api/:path*"
       }
     ]
   }
   ```

   Replace the destination placeholder with the actual Render hostname, then redeploy Vercel. The existing frontend already calls `/api`, so no frontend API URL setting is needed.
7. Set `CLIENT_ORIGIN` in Render to the exact production Vercel origin (for example, `https://famebrain-store.vercel.app`), then redeploy the API. If you use a custom domain, use that origin instead.
8. Test the live catalog, account/admin sign-in, session persistence, checkout, and password reset. Configure the Vercel production domain in `CLIENT_ORIGIN`; preview deployment domains are not automatically allowed.

For production, choose an always-on Render instance to avoid cold starts during checkout. Keep secrets in Render's environment settings, not in `vercel.json` or committed `.env` files.

## API overview

- `GET /api/products` — public catalog
- `POST /api/orders` — place an order; prices and stock are verified by the server
- `GET /api/admin/session`, `POST /api/admin/login`, `POST /api/admin/logout` — admin session
- `POST`, `PUT`, `DELETE /api/admin/products[/:id]` — admin product management. Product details include a description, size, color, and material/quality. Requests accept image paths/HTTPS URLs or `multipart/form-data` uploads using the `productImage` field. Uploads accept JPEG, PNG, or WebP up to 2 MB.
- `GET /api/orders/admin` — admin order list
- `/api/account/*` — customer registration, login, profile, addresses, cart, wishlist, avatar, and password reset

## Testing with Postman

Set `baseUrl` to `http://localhost:3001` (or your API host). For every state-changing request, add an `Origin` header whose value exactly matches one entry in `CLIENT_ORIGIN`, for example `http://localhost:5173`. This is intentional CSRF protection; do not disable it for Postman. Use `Content-Type: application/json` with JSON request bodies. Postman’s cookie jar should retain the session cookie after admin or customer login and send it on subsequent requests. Log in before testing protected routes.

Admin and customer sessions use HttpOnly, SameSite cookies stored in MongoDB. Mutating browser requests require an allowed same-origin header. Global and route-specific rate limits use MongoDB-backed counters shared across API instances. Production deployments must use HTTPS, set `NODE_ENV=production`, and configure `CLIENT_ORIGIN`.
