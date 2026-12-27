# IRIS founding archive

Stop your development server and merge this update into the IRIS Prism project beside package.json. Replace matching files. This patch builds on the Campus Ambassador gallery release. It does not replace the team roster, editor, photographs or environment files.

Run npm run dev and visit http://127.0.0.1:3000/about. The page also opens from Community → About IRIS Summit and the shared footer. Click the envelope or a letter button to read the founder’s letter. Use Escape or Close to return to the story.

The account of July 2025 is approximate. The letter is a draft in Harsh’s voice for his review before publication. The animated sign-off is a hand-drawn lettering treatment, not his personal signature. The charity section describes a plan. Review the wording about age and “this year” when updating the story after 2026.

Edit the story, letter and SVG artwork in frontend/src/About.tsx. Styles and grain are in public/archive.css and public/archive-grain.svg. No new dependencies or database changes. For production run npm run build. The browser regression test runs with node tests/about.mjs on Linux after the build.
