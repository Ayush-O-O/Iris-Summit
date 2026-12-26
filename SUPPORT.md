# IRIS fundraiser and sponsorship update

Merge into IRIS-Summit-v11-Next beside package.json after installing the About release. Back up any local changes first. This patch includes an initially empty frontend/campaign.json. Keep your edited version on subsequent installs. Run npm ci and npm run dev. Open /fundraiser or /sponsorship on http://127.0.0.1:3000.

## Publish materials

Run npm run ui in a separate terminal. Open http://127.0.0.1:5173/editor.html on that machine and expand Fundraiser & sponsorship. Keep this local editor off public networks. Use approved files only. Your PDF may be up to 10 MB. The poster and QR accept PNG, WebP or JPEG up to 5 MB each. Supply a plain UPI payment QR without a fixed amount, and enter the same UPI ID on the form. Check the decoded payment recipient in your own banking app before opening. The editor checks the ID match only.

Save campaign files. Commit frontend/campaign.json and public/campaign along with the code and rebuild. These are public assets, including the payment ID and QR even when the contribution form is closed. Never place proof images, keys or other private data here. Before adding the PDF the sponsorship page offers the short text brief. Enquiries are downloadable drafts. No email destination was supplied.

## Before accepting donations

The default is closed. Confirm the beneficiary, update the copy in frontend/src/Support.tsx, publish your contact and privacy information, decide a retention period and configure deletion. Verify that the receiving account is authorised for the fundraiser. Avoid distributing a poster with payment instructions before opening.

Use a private AWS S3 bucket with public access blocked, a name with no dots and a dedicated server identity with s3:PutObject on only the iris-receipts/* prefix. Give authorised reviewers separate read access. In Vercel set server-only variables IRIS_RECEIPT_BUCKET, IRIS_RECEIPT_REGION, IRIS_RECEIPT_KEY and IRIS_RECEIPT_SECRET. Keep the existing APP_ORIGIN and Upstash REST variables. Do not prefix credentials with VITE_ or NEXT_PUBLIC_. Never commit secrets. No Supabase Storage setup is involved.

Test in a private staging deployment with IRIS_DONATIONS_OPEN=true, a matching APP_ORIGIN and a sample screenshot. Check the resulting object before enabling production. The opening check tests configuration presence, not AWS permissions or payment delivery. Only set IRIS_DONATIONS_OPEN=true in production once ready, then redeploy. Disable it and redeploy to pause donations.

The API accepts a required screenshot up to 4 MB and stores a re-encoded WebP in iris-receipts/. The receipt metadata on the object is Base64 JSON containing the donor's name, email, amount, reference, submission ID and time. Treat that metadata as private. To decode locally, copy the receipt metadata value and use PowerShell on a trusted machine.

    [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((Get-Clipboard).Trim()))

Check the receiving account manually before marking a donation verified. A submission ID only acknowledges receipt of proof. No automated settlement, donor emails or public totals are included. Repeated references for the same payee are blocked while the object exists.

## Checks

npm test and npm run build. After the build, node tests/support.mjs checks the closed state and sponsorship UI in Linux Chromium. The receipt test mocks S3.
