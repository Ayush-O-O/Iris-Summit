# IRIS Summit v11 · Next.js migration

This is the original v11 website on a Next.js App Router server. It includes the homepage, Event 01, Committees & Councils and Secretariat admin page. The public design, wording, logo, typography, navigation, dossier, sponsorship content, seat illustrations and ink animation are preserved. The new staff dashboard and other modules from the separate IRIS-Operations project are deliberately outside this release.

## Run on Windows in VS Code

1. Extract IRIS-Summit-v11-Next.zip and open the extracted IRIS-Summit-v11-Next folder in VS Code. Keep the original v11 folder as your backup.
2. Use Node.js 22 or 24 and npm. In the terminal, run:

~~~powershell
npm ci
npm run dev
~~~

3. Open http://127.0.0.1:3000/. Do not use Live Server for this version. The Next.js server supplies the pages and APIs. The site initially needs no new environment variables: the same IRIS project URL and publishable browser-safe key from v11 are stored in lib/project.json on the server.
4. Use http://127.0.0.1:3000/admin for your Secretariat workspace (it redirects to the original admin.html URL). Sign in with your individual, confirmed, allowlisted Supabase Auth account. A first-time authenticator screen will show the enrollment QR. Scan it privately in your authenticator app and enter the current six-digit TOTP. If you already have a verified factor, enter the code from that factor. No password or authenticator secrets should be sent in chat.

If port 3000 is busy, run npm run dev -- --port 3001 and use the corresponding URL. Local development is bound to 127.0.0.1. The app uses an in-process session store and temporary rate limiter automatically. Restarting the dev server invalidates those sessions.

## Editing the site

| Location | Purpose |
|---|---|
| site/index.html | The ORIGINAL homepage HTML. Edit this as you did before. |
| site/event-01.html | Your original dark Online MUN page and practice timer. |
| site/committees.html | Parliament drawing, committee briefings and seat matrix. |
| site/admin.html | Original Secretariat interface plus a private authenticator step. |
| public/style.css | Original main styles, unchanged. |
| public/ink.js | Original ink animation, unchanged. |
| public/script.js | Original homepage behavior. Waitlist uses the same-origin API now. |
| public/admin.js | Server session and admin actions. |
| public/assets/ | Original logo, downloadable dossier and sponsorship assets. |
| app/route.ts and app/[page]/route.ts | Next.js document routes. |
| app/api/[...path]/route.ts | Next.js server APIs. |
| lib/ | Sessions, validation, database requests and security. |

The App Router's GET route handlers serve the actual HTML documents. This deliberately keeps the original DOM, inline SVG scripts and animation lifecycle intact. These pages are HTML and vanilla JS, not newly recreated React components; the framework is Next.js and the API runs server-side. We can convert individual pages into React later if useful without redesigning them. Legacy .html URLs still work. /admin, /committees and /event-01 redirect to the existing URLs to preserve link behavior.

## Existing backend integration

- POST /api/waitlist validates full name, email and Indian mobile number, then calls the existing iris_join_waitlist function.
- GET /api/seat-counts returns only committee codes and aggregate filled-seat counts. Original matrix behavior is unchanged.
- POST /api/admin/login verifies the confirmed allowlisted user with Supabase, and prepares TOTP. POST /api/admin/mfa verifies the authenticator. Access tokens live in the server session store. A random HttpOnly SameSite=Strict cookie identifies the session. Pending sessions expire after five minutes and active sessions after at most 30 minutes or the underlying JWT's expiry. Logout deletes the server session.
- POST /api/admin/dashboard loads authorised dashboard and paginated waitlist data, and POST /api/admin/seats uses the existing optimistic previous-count check. Both require an active verified server session.
- POST /api/admin/logout ends the session and attempts Supabase local sign-out.
- No new database tables or changes are required for these existing v11 functions. Do not rerun the original setup.sql. Existing staff tables/functions are unaffected.

## Production configuration and security

Local development works without new credentials. This version is not a static export. Deploy using a Node.js Next.js host, preferably Vercel. The production POST endpoints require Upstash and APP_ORIGIN. Copy .env.example to .env.local for local configuration or set variables on your host. Do not commit .env.local.

~~~dotenv
APP_ORIGIN=https://your-real-domain.example
UPSTASH_REDIS_REST_URL=your-redis-rest-url
UPSTASH_REDIS_REST_TOKEN=your-redis-rest-token
~~~

The Supabase URL/key can optionally be overridden with SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Never put a service-role or secret key in browser code. The existing project publishable key is safe to use as configured. Configure isolated test and production Redis databases. Set APP_ORIGIN exactly (scheme and host, no trailing slash), use HTTPS, and configure the DNS/domain. If you host additional subdomains, check that all support HTTPS before enabling HSTS.

The server uses Redis for production session state and fixed-window rate limits. Password and MFA attempts are limited separately per IP and account, with five attempts per 15 minutes, including successful attempts. On Vercel the IP is taken from the platform's trusted x-vercel-forwarded-for header. Elsewhere the implementation deliberately falls back to a shared bucket, rather than trusting arbitrary client forwarding headers. Other hosts should configure a trusted IP adapter before heavy use. Local development uses memory and a shared loopback bucket. Dev cookie is loopback-only HTTP; production cookie is Secure and HttpOnly. POST requests require the same origin, JSON and strict schemas. Headers deny framing and inline script hashes preserve existing inline scripts; inline styles are needed for the original animations.

**Legacy access caveat.** The existing v11 Supabase functions and their original grants were deliberately left operational so your previous site continues working. The new API adds authentication, TOTP and rate limiting on its own routes, but someone calling the old Supabase RPCs directly can still bypass these new route-level controls. Before production cutover, move legacy waitlist writes and admin operations behind server-only functions or enforce equivalent MFA/rate limits at the database/edge layer, revoke superseded browser grants, and test both positive and negative access cases. Do this after verifying your migration and retiring the old browser-based copy. No database permission changes have been performed by this migration. The proposed staff panel remains separate.

## Verification

~~~powershell
npm test
npm run check
npm run build
~~~

Local tests cover strict request validation, cross-origin rejection, anonymous admin rejection, opaque server sessions and revocation, and security headers. In the migration workspace, desktop and mobile screenshot comparisons of all 4 v11 pages showed pixel-for-pixel matches with the original. The browser behavior test uses synthetic backend responses, including login, MFA, waitlist and seat counts. For optional Linux browser comparison, set IRIS_V11_ORIGINAL to the original v11 directory and run npm run test:ui. It uses Chromium for serverless Linux, not intended as a Windows setup step.

A real read-only HTTP request via this Next.js server retrieved all 8 existing committee seat counts. The server rejected a request to the admin dashboard without authentication (401), and an invalid waitlist request (400). The migration did not submit test waitlist entries or change live counts. Live authenticated sign-in/TOTP, production Upstash, and real write operations remain to be verified with your own staging test account. Do not treat the successful tests or dependency audit as a guarantee of security.
