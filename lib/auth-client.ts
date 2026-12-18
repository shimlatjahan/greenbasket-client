import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields } from 'better-auth/client/plugins';

const rawBaseUrl =
  process.env.NEXT_PUBLIC_AUTH_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:5000';

// Better Auth mounts at <server-origin>/api/auth by default
const authBaseURL = rawBaseUrl
  .replace(/\/api(\/v\d+)?\/?$/, '')
  .replace(/\/$/, '');

export const authClient = createAuthClient({
  baseURL: authBaseURL,
  fetchOptions: {
    credentials: 'include',
  },
  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'customer',
          input: true,
        },
      },
    }),
  ],
});

export const { signIn, signUp, signOut, useSession, getSession } = authClient;