# IRIS staging checks and recovery

## Local rehearsal

Run from the repository root with Node 24. The archive drill needs Bash, rclone, OpenSSL and GNU coreutils. Keep provider credentials out of this rehearsal.

```sh
npm ci
npm ci --prefix checks/isolated
npm test
node --test portal/tests/*.mjs frontend/secretariat/*.test.mjs checks/listener.test.mjs
npm test --prefix checks/isolated
bash ops/drill.sh
npm run check
npm run build:cf
node_modules/.bin/wrangler deploy --dry-run
```

The local database tests use PGlite and simulated Supabase topic and identity functions. They check broadcast policy enforcement, membership revocation, a database restore and the recovery inventory query. The load test simulates 800 signed-in readers and 800 registrations in batches of 20. Its handler reads use fixtures and its SQL writes serialize in PGlite. Auth provider time, network latency, object storage, Workers CPU and rate limits still need a hosted test.

The archive drill encrypts a mock dump and synthetic files on disk, retrieves them, checks their hashes and tests missing receipt detection. It does not run pg_restore. The runner and cron schedule below are inactive until provisioned.

## Backup runner

Use a restricted runner with encrypted temporary storage, matching PostgreSQL tools and rclone. Supply these settings through the runner's private configuration.

- PGSERVICE points to a read-only PostgreSQL service able to dump public and iris_portal, including all rows under RLS.
- IRIS_B2_PRIVATE points to the private prefix, for example privateSource:iris-private-files/portal.
- IRIS_B2_PUBLIC points to the public material prefix, for example assetSource:iris-public-assets/assets.
- Use independent read and list credentials restricted to each source prefix. Keep both buckets private.
- IRIS_VAULT names an independent rclone crypt remote including the trailing colon. Store its recovery credentials separately. Set IRIS_RECEIPTS only for a separate legacy receipt remote.
- Prevent overlapping jobs. Suspend object purges during backup. Budget for full copies of both prefixes on every run. Check capacity and retention before enabling the example cron entry.

Run bash ops/backup.sh. Alert on nonzero exit or a missing scheduled success. Preserve the UTC timestamp. A COMPLETE marker confirms byte verification only. Separately protect Supabase Auth identities, provider configuration, Realtime policies, Worker secrets and the deployment revision.

## Isolated restore

Use an empty disposable PostgreSQL cluster with required extensions, roles and schemas for provider functions. Set PGSERVICE to iris_restore_drill with database name iris_restore_drill. Never point this service at the live database. Run bash ops/restore.sh TIMESTAMP. The script verifies the manifest, restores the database and checks references to private files, issued artwork and public media. Decrypted files are removed on exit. No B2 uploads occur.

For a full drill, copy the recovered prefixes to isolated buckets using a separately controlled recovery process. Test sign-in, role revocation, paper and receipt downloads and public images there. Record the recovery duration and latest recovered write. Reconcile newer writes before any cutover.

## Hosted release gates

The staging Worker caches public Prism seat counts for up to ten seconds in Redis. Missing counts remain unavailable. Set IRIS_DISABLE_SEAT_CACHE to 1 to bypass this cache. A Redis timeout falls back to the public database projection. Background portal reads include a validator for the current user, event, role, revision and five-minute window. A 204 means the authenticated browser can keep its current view. Manual reloads bypass this check. File downloads and writes always use normal authorization.

Keep IRIS_CACHE_EPOCH unset until the Redis destination is approved for private portal responses. Test revocation, cache latency and quotas before enabling. Rotate the epoch after any restore. All database writes affecting permissions must advance the revision.

The staging Worker bridges a verified Supabase session to a private event channel. Only empty ready and refresh events reach the browser through /api/live. The server closes the channel within four minutes or before token expiry. Reconnection rechecks membership. Existing channels may receive empty hints until renewal. Portal reads always require fresh authorization. Focus updates and 60-second polling remain available. Set the Worker variable IRIS_DISABLE_LIVE to 1 to stop new streams without stopping normal reads.

For an isolated project, disable public channel access and apply portal, scope and realtime SQL in order on a clean test database. Verify subscription rejection, renewal, logout and event switching. To verify staging, use two signed-in browser windows with the same event and an approved test task. Keep the receiving window visible without changing focus. Check the /api/live event stream for ready, then refresh and an authenticated /api/portal read after saving the task. Confirm a different event gets no refresh. Watch connection limits and iris_realtime_notify_failed warnings.

Use synthetic data in a separate deployment for the hosted load test. Monitor Worker CPU failures, errors, upload reconciliation and missing receipts. Stop on permission failures or lost writes. Roll back the Worker to the previous protected deployment if needed. A Worker rollback leaves database writes and uploaded objects intact.

## Technician dashboard

Apply portal/production/telemetry.sql once after the portal schema on a Supabase installation. This service-role-only function checks the active user and event membership before producing a summary. The Worker returns only approved totals. Access requires the Technical & Digital Operations role. To run the browser fixture after build:cf, use node tests/technical-browser.mjs.

Service readings refresh every minute while the panel is visible. The database size is project-wide. Counts refer to the selected event and its active members. Private bytes include deduplicated file references and issued artwork with known sizes. The Worker reads metadata for one referenced object per B2 bucket. This does not measure all versions stored or prove write access. Redis latency includes PING and DBSIZE. Brevo totals use account-wide transactional statistics for one day. Realtime distinguishes the browser subscription from stored event broadcasts. The Recovery card shows automated archive checks and isolated restore results separately from manual notes.

For optional Cloudflare totals, set IRIS_CF_ACCOUNT_ID as a Worker runtime variable and IRIS_CF_ANALYTICS_TOKEN as an encrypted Worker secret with read access to this account's analytics. The query is limited to iris-summit over the previous 24 hours. Without this pair the card reports elapsed time for the dashboard check. Never paste credentials into a portal record. A failed refresh preserves the prior values with their timestamp and a warning. Manual allowances remain separate, with one latest reading per service and unit.

## Automated recovery reporting

The backup and isolated restore runners can publish a small status object after each run. Configure a separate rclone remote with write access restricted to the private bucket prefix portal/iris-health- and set IRIS_REPORT_REMOTE to the remote and parent path, for example reports:iris-private-files/portal. Keep source credentials read-only and keep the encrypted vault independent. Use an absolute RCLONE_CONFIG on the runner. Do not give these credentials to a browser or commit them.

The fixed keys iris-health-backup and iris-health-restore contain only the job and its outcome. A failed command reports failure. A successful backup reports after the encrypted copy and byte comparison. A successful restore reports after the isolated database restore and object checks. If reporting is configured but fails, the script exits nonzero. Missing reports remain unverified. The dashboard uses B2 modification times and flags archive reports after 36 hours and restore checks after 31 days. No restore job runs automatically against a live database. Test reporting with bash ops/drill.sh using a local backend before configuring an external runner. A separate runner alert is still required if the dashboard or storage is down.
