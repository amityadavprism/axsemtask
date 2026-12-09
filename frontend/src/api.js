const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
const API_URL = configuredApiUrl || '/api';

export async function apiRequest(path, options) {
  if (import.meta.env.PROD && API_URL.startsWith('/')) {
    throw new Error('Set VITE_API_URL in Vercel to your deployed backend URL, ending with /api, then redeploy the frontend.');
  }

  const response = await fetch(`${API_URL}${path}`, options);
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`The API at ${API_URL} did not return JSON. Check VITE_API_URL and make sure the backend is deployed.`);
  }
  return { response, data };
}
