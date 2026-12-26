# IRIS Ambassador gallery

Merge this patch beside package.json in the existing Vite + React IRIS Prism project with the team editor installed. Replace matching files. The patch includes the latest paper plane hero. It excludes public/team/roster.js and your photos. Back up the current roster before editing.

1. Stop and restart the Vite server with npm run ui.
2. On that computer, open http://127.0.0.1:5173/editor.html and choose Campus Ambassadors, then Add CA.
3. Enter a name and choose an approved photo. A 512 × 640 px portrait fits exactly. JPEG, PNG and WebP uploads are saved as WebP. Select Save all changes. No individual sign-in account is created.
4. Refresh http://127.0.0.1:5173/campus-ambassador#ambassadors. To use the combined site instead, restart npm run dev and visit http://127.0.0.1:3000/campus-ambassador#ambassadors.
5. Publish the code, updated public/team/roster.js and new public/team/photos files together through your usual deployment workflow. Only publish details and photos you have permission to share.

The editor and write endpoint run on the local Vite development server only. They have no separate account login. Keep this server on loopback and do not expose it through a public tunnel. The public site only reads the public roster.
