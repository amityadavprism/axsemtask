# Orbit OTP sign-in

A React/Vite registration and sign-in screen backed by an Express API. Accounts are created and authenticated with a six-digit email OTP; there are no passwords.

## Run locally

Open two terminals from the project folder:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm run dev
```

Open the Vite URL printed in the frontend terminal. Vite proxies `/api` requests to `http://localhost:5000`.

In local development, the API returns a preview code and the UI displays it so the flow works without email credentials. Users and codes are held in memory, so restarting the backend clears them. Before production, configure an email delivery provider and persistent user storage; production mode currently refuses OTP requests until email delivery is implemented.

The API supports `GET /api/health`, `POST /api/auth/request-otp`, and `POST /api/auth/verify-otp`.
