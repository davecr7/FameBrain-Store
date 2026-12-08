# Famebrain Store

Famebrain Store is a full-stack e-commerce application with a responsive storefront, customer accounts, product catalog, cart and checkout, and a protected administration dashboard.

## Features

- Browse, search, and filter products; open product details from the catalog.
- Register and sign in with email/password or Google.
- Manage account details, delivery addresses, cart, and wishlist.
- Place cash-on-delivery orders.
- Manage products and customer orders through the admin dashboard at `/admin`.
- Add product descriptions with size, color, and material/quality specifications; upload JPEG, PNG, or WebP images up to 2 MB.
- Store products, orders, sessions, and account data in MongoDB.

## Technology

- React and Vite frontend
- Node.js and Express API
- MongoDB with replica-set transactions
- Vercel frontend and Render API deployment

## Requirements

- Node.js 22.x
- npm
- MongoDB configured as a replica set (local or hosted)

## Local development

From the `famebrain-e-commerce` directory:

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Create the backend environment file:

   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```

   Set `MONGODB_URI`, a unique `SESSION_SECRET` (at least 32 characters), and the initial `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 14 characters). The sample also includes optional SMTP and Google OAuth settings. Keep `backend/.env` private and never commit it.

3. Start the API and storefront:

   ```sh
   npm run dev
   ```

   The storefront runs at `http://localhost:5173` and the API at `http://localhost:3001`. The API initializes the first admin and sample catalog when connecting to an empty database.

The database must be a replica set because checkout uses a transaction to save orders and update stock atomically.

## Administration

Open `http://localhost:5173/admin` and sign in with the configured admin credentials. Admin access is intentionally omitted from the customer navigation and is protected by a server-side session.

The dashboard supports product and order management on desktop and mobile. Product forms accept either an image path/HTTPS URL or a local JPEG, PNG, or WebP upload. Uploaded files are limited to 2 MB.

## Validation

Run these commands from the project directory:

```sh
npm test
npm run lint
npm run build
```

## Deployment and API details

See the [backend deployment and API guide](backend/README.md) for environment variables, Google OAuth configuration, Render/Vercel setup, and endpoint details.
