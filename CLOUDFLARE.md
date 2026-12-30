# IRIS staging on Workers

Use the cloudflare-staging branch only. The Worker is separate from the Next.js local dev server. It serves Vite assets and uses the portal and account handlers through a Workers adapter. There is no need to run SQL again.

## Workers Builds

1. In Workers & Pages create an application from GitHub. Limit access to Ayush-O-O/Iris-Summit. Choose cloudflare-staging as this Worker's production branch, not main. Use iris-summit as the Worker name, repository root as the root directory, npm run build:cf for build, and npx wrangler deploy for deploy. Disable other branch builds. Use Node 24.
2. The first deploy stays locked (503) until a staging password is configured. Add runtime Secrets under Worker Settings, Variables and Secrets. Never put secrets in GitHub or the build command.
3. STAGING_PASSWORD should be a unique random ASCII password of at least 16 characters, distinct from any IRIS or provider password. Browser username is iris. This protects the staging preview. IRIS sign-in is separate.
4. Supply SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY for the existing IRIS-MUN project and UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for a test rate limiter. Use the exact secret names. Keep Redis view caching off. The Founder already exists. Do not set IRIS_OWNER for this existing database.
5. Verify the address matches APP_ORIGIN in wrangler.jsonc. If different, correct APP_ORIGIN before testing sign-in. Open /portal in a private browser. Test with an existing staff account. The DB is shared with the working portal, so changes persist. Do not use real delegate data. The current email templates still use the Supabase project Site URL. Change it only after verifying the hosted address.
6. Public registrations, waitlist and public contributions remain closed. Staging allows role-authorised document artwork, public assets, profile photos, papers and payment evidence. Manual paid registration and financial entries affect the shared database. Use an isolated fixture for financial tests. Only use staging for internal tests. Live email, sessions, cross-device updates, CPU limits, backups and rollback need hosted verification. Do not promote this branch to main.

## Local checks and rollback

Run npm ci, npm run build:cf and npx wrangler deploy --dry-run. Run node --test portal/tests/*.mjs. For local Next.js development see README.md. The Worker does not require a Next.js build.

To stop staging, remove the staging password secret and verify the 503 response, or disable the staging route. Roll back only to a known protected version. Stopping the Worker does not revert shared database writes.

## First deployment checks

Open Deployments and check that the new build shows cloudflare-staging. A previous main build can still show a missing build:cf script. Check that the new build runs both Vite builds and reaches the Wrangler upload.

After deployment, use the address shown under Domains. With the staging password unset, the expected response is HTTP 503 with “Staging locked.” Once the password is configured, an unauthenticated request should receive HTTP 401. After entering the staging credentials, verify /portal loads and /portal/index.html redirects to /portal. If the portal reports missing runtime secrets, check the five settings above in the Worker runtime. Keep all secret values out of screenshots.

## Member invitation email

Set BREVO_API_KEY as a Worker runtime secret for Brevo transactional email. Use a Brevo API key, never an SMTP password. Verify iris.summit.27@gmail.com as a sender in that account. No database migration is needed. Pending invitations created before this change need an explicit Resend invitation. Existing users with access receive the usual in-app membership update.

After adding a controlled test address, check Members for the send result. Check delivery queries Brevo for the latest attempt. Accepted means Brevo queued the email. Delivered means the recipient server accepted it. Neither proves inbox placement. If the outcome is unknown, inspect Brevo transactional logs before resending. The invitation contains no credentials. Arrange staging access separately for trusted testers only. Use Activate and Send or resend code to request the separate Supabase OTP.

## Private document designs

Create a private R2 bucket for staging. Keep public access off. Bind it to the Worker as IRIS_DOCUMENTS. For repeatable Git deployments, set IRIS_DOCUMENT_BUCKET in Workers Builds build variables to the existing bucket name. The Cloudflare build writes that binding to the temporary checkout. Do not store access keys in source. Keep the same bucket for existing editions. Back up the portal/ prefix along with the database. When the binding is absent, the existing server-side R2 credentials are used if configured. The built-in document designs work without storage.

Founder → Documents → Manage templates. Upload a blank PNG, JPEG or WebP, select each field and place it by clicking the preview. Zero size hides an optional field. Save the design separately per type and event. Issuers select a recipient under the role that owns that document. CA completion requires a finished event. New issues retain their artwork key, content, date and layout. Historical documents retain the previous rendering. The two names are illustrative lettering only. They do not assert individual approvals or cryptographic signatures.

## Backblaze B2 alternative

For a new staging installation without R2, create a private B2 bucket and a dedicated application key restricted to that bucket, with read and write access and the portal/ prefix. Do not use a master key. In Worker runtime settings set B2_PRIVATE_BUCKET and B2_ENDPOINT (the S3 endpoint displayed for the bucket). Add B2_KEY_ID and B2_APPLICATION_KEY as encrypted secrets. Set the four together. No build variable or R2 binding is needed.

Any private B2 setting or B2_ENDPOINT selects B2 for portal storage. Do not change providers on a populated installation until the portal/ objects and backups have been migrated and verified. Test with a synthetic document design and check the resulting preview after reloading. Public bucket access must remain disabled. Private downloads require a current workspace permission check. Registration evidence is available to its owner and Finance. Paper submissions require an approved delegate allocation during active dates. Only the submitting delegate and assigned board members can download the paper.

## Public assets in a separate private B2 bucket

Use a second key scoped to the public-assets bucket and assets/ prefix. Reuse the account's B2_ENDPOINT. Add runtime secrets B2_PUBLIC_BUCKET (exact bucket name), B2_PUBLIC_KEY_ID and B2_PUBLIC_APPLICATION_KEY. Preserve the existing private bucket settings. Keep both buckets private. No browser CORS setup is needed for Worker-mediated uploads.

In the Founder dashboard use Public assets to upload an approved PDF, PNG, JPEG or WebP up to 5 MB. Each upload gets a fresh URL under /media/ and a new object under assets/. Open asset or Copy link to test. This does not place a link on the homepage. Staging authentication precedes all reads. The Worker attempts to cache only successful public asset reads for 24 hours at the edge, while staging browser responses remain private and uncached. Use a new URL for replacements. Never put delegate documents here.

For team or ambassador portraits, copy an approved image link from Public assets and paste it into the local team editor's Public asset field. Save and deploy the roster change. The editor stores the relative /media/ path. Previewing the image requires the Worker route on the same host. Private profile photos never populate the public roster automatically.
