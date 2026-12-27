# IRIS Summit

Run npm ci and npm run dev from this folder. Next serves the React app bundled by Vite. Run npm run ui for the local team and campaign editor. Run npm test and npm run build before deploying.

The remaining public APIs provide seat counts, waitlist signup and fundraiser contributions. Configure APP_ORIGIN, Supabase public project settings and Upstash for production form limits. See SUPPORT.md for receipt storage.

The old account and dashboard routes are retired. Removing repository files does not undeploy previous releases or Supabase functions, revoke database grants or delete users. Review remote services separately.
