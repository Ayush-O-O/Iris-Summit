# IRIS Prism • Vite + React update

Apply this update to the existing IRIS-Summit-v11-Next project with the live workspace, recovery and team directory installed. It is a merge package. Keep your local .env files, team roster, photos, styles and server code. No passwords, member data or environment files are included.

## Windows

1. Stop the server. Back up your work or commit your existing changes on a separate branch.
2. Extract the ZIP into the folder containing the project's package.json. Merge the directories and replace matching files. Do not delete whole folders. If your local dependencies differ from the previous Vite phase, merge the package scripts and keep your additional dependencies.
3. In PowerShell inside that folder, run npm ci and then npm run dev. Visit http://127.0.0.1:3000. Run npm run ui in a second terminal for the public Vite development preview on port 5173. Use port 3000 for authentication and form testing.
4. For production run npm run check, npm test and npm run build. The browser tests use Linux Chromium. Run npm run test:ui after building, npm run test:teams and node tests/staff.mjs on Linux.
5. Keep the Vercel Next.js preset and default output with npm run build. It builds the Vite bundles and then the Next server. Review the preview before publishing. Keep your existing Supabase, Upstash and origin settings.

## Seat counts

After the updated API is live, run the included supabase/prism.sql once in the intended Supabase project's SQL editor. It adds absent committee rows only. It leaves old totals intact. Check any existing UNW and Lok Sabha counts before launch. Set the five approved totals in your private seat controls. Unpublished counts remain unavailable. The public matrix refreshes every 30 seconds while open. No portfolio details are used.

## Source map

- frontend/src/main.tsx holds the shared public navigation, footer, home and team shell. Team entries and portraits stay under public/team.
- frontend/src/Prism.tsx and Chamber.tsx use the same five entries from committees.ts. /event-01, /summit and /iris-prism remain aliases of /prism. Old HTML URLs continue to work.
- Register Now opens the event. The form collects interest only. Profile explains when delegate sign-in opens. Delegate accounts and committee dashboards are future work.
- frontend/private contains React screens rendered to static markup at build time. Vite bundles the existing staff, portal and admin controllers separately. The staff tools retain their role-specific navigation. Next serves all API routes and enforces permissions. The old public landing scripts are no longer referenced.
- npm run build:ui regenerates site/admin.html, app/staff/screen.json, frontend/private/screens.json and public/iris-ui. Edit the TSX sources instead of generated files.
