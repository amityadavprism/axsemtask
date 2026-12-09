# Orbit

React/Vite dashboard with MongoDB-backed email verification, sign-in, password reset, role-based access, Cloudinary profile photos, and Gmail OAuth2 email delivery.

## Run locally

Use two terminals from the project root:

```sh
npm --prefix backend install
npm --prefix frontend install
npm run dev:backend
```

In the second terminal:

```sh
npm run dev:frontend
```

Set the backend values in `backend/.env`. The Vite development server proxies `/api` to `http://localhost:5000`.

## Deploy to Vercel

Import the repository into Vercel with the **project root** as the Root Directory. `vercel.json` builds the frontend and routes API calls to the serverless function under `api/`; client-side paths such as `/dashboard`, `/profile`, and `/admin` load through the SPA fallback.

Add these environment variables in Vercel Project Settings for Production and Preview as needed:

- `MONGO_URI`
- `ADMIN_EMAILS` (comma-separated email addresses to promote to admin)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_USER`
- `OTP_SECRET` (optional; if omitted, a stable key is derived from `MONGO_URI`)
- `VITE_API_URL=/api` (optional; this is the frontend default)

Do not add secrets with a `VITE_` prefix. Only browser-safe configuration belongs in frontend variables. The Cloudinary API secret stays in the serverless API.

MongoDB must accept connections from the deployed Vercel function. Vercel does not load local `.env` files; configure the values in Project Settings, then redeploy after changing them.

## Build locally

```sh
npm run build
```
