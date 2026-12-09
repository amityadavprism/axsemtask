# Orbit

React/Vite frontend and Express/MongoDB backend kept as separate applications.

## Run locally

Start the backend in one terminal:

```sh
cd backend
npm install
npm run dev
```

Start the frontend in another terminal:

```sh
cd frontend
npm install
npm run dev
```

The frontend's `/api` requests are proxied to the local backend at `http://localhost:5000` by Vite.

## Deploy separately

### Frontend on Vercel

Create a Vercel project with **Root Directory** set to `frontend`. Its `vercel.json` builds the Vite app into `dist` and serves client-side routes such as `/dashboard` and `/profile`.

Set this frontend project environment variable to the public URL of the deployed backend:

```text
VITE_API_URL=https://your-backend-host.example.com/api
```

Redeploy the frontend after adding or changing the variable.

### Backend on a Node.js host

Deploy the `backend` folder as a persistent Node.js web service. Use `npm install` as the build/install command and `npm start` as the start command. The service listens on `PORT` (default `5000`). Set `CLIENT_ORIGIN` to the Vercel frontend URL.

Add the remaining backend variables from `backend/.env.example` to the backend host's environment settings. Do not put Cloudinary, Gmail, or MongoDB secrets in frontend variables.
