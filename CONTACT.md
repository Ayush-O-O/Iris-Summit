# IRIS Secretariat contact update

Merge into the IRIS-Summit-v11-Next folder after the Event Series update. Replace matching files. Run npm run dev, then visit http://127.0.0.1:3000/contact and http://127.0.0.1:3000/delegate-portal. There are no new dependencies, keys or database migrations. If tsx is missing, run npm ci --include=dev before restarting.

The five numbers use India's +91 prefix. The fourth is +91 70501 14104 and the fifth is +91 77394 33709. All are public. Confirm consent and ownership before publishing. Edit contact details in frontend/src/Contact.tsx and update the address in public/assets/dossier.txt if it changes.

The message form opens the visitor’s selected email or WhatsApp app for review and sending. IRIS does not store or automatically send the draft. Delegate Portal currently explains when sign-in opens. No private allocations are published. The existing staff and admin routes are unchanged.

Test with npm run build, npm test and node tests/contact.mjs on Linux with Chromium available.
