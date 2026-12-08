# Storefront frontend

The Famebrain Store frontend is a React application built with Vite. It provides the customer storefront, account experience, checkout, and the responsive admin interface.

## Development

For the complete local setup, including MongoDB and backend configuration, see the [project README](../README.md).

From the project directory, start both services with:

```sh
npm run dev
```

To run only the storefront, run this command from the `frontend` directory:

```sh
npm run dev
```

The Vite server runs on port 5173 and proxies `/api` requests to the local API at `http://127.0.0.1:3001`.

## Checks

Run from the project directory:

```sh
npm run lint --workspace frontend
npm run build --workspace frontend
```

The production build is written to `frontend/dist`.
