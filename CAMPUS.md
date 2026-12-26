# Campus Ambassador page

Merge into the existing IRIS Prism Vite + React project beside package.json. Replace the matching files. This update keeps your team editor, roster, photos, credentials and staff workspace. Back up any custom changes to frontend/src/main.tsx, lib/document.ts or app/[page]/route.ts first.

Run npm run dev and open http://127.0.0.1:3000/campus-ambassador. The menu under Summit & Portal and the footer both link here. Both Apply now links use Google Forms. Check your form's response settings before announcing applications.

The React component and Google Form URL are in frontend/src/Campus.tsx. The CSS is in public/campus.css. There are no new packages or SQL migrations. The private /ambassador route is unchanged. Run npm run build before node tests/campus.mjs on Linux.
