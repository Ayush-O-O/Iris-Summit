# IRIS Summit event series

Merge this patch into IRIS-Summit-v11-Next after the Support update, beside package.json. Replace matching files, then run npm run dev. No dependencies or database changes. The local editor, roster, payment configuration and uploaded files are preserved.

Visit /events, /event-02, /prism and /sponsorship. Review any previously uploaded sponsorship PDF in the local editor before publishing. Remove it if it references the wrong edition or reveals confidential information.

## Adding an event

Edit frontend/events.json. This file is public and included in the browser bundle. Never put unreleased details in it. A teaser needs only a unique number and sealed set to true. For a published event, append an object such as

    {
      "number": "03",
      "name": "Public event name",
      "format": "Public format label",
      "summary": "Public event description",
      "action": "Register",
      "link": "https://example.org/replace-with-your-registration-link"
    }

Replace the example values before publishing. The site automatically generates /event-03 and links it from navigation, the home programme and /events. The action and link are optional. Reserve page for a custom built page like /prism. Keep numbers unique. To reveal an edition, replace its teaser entry with public fields, retaining its number and any sponsorship flag.

Only one published entry should be featured. The global Register Now links lead to that entry's custom page or registration link. Prism keeps its existing committees, dossier and interest list. Other events do not share its allocations or signup data. This patch adds public pages and links, not separate delegate databases.

Keep sponsored on Event 02. Public tier descriptions use format-neutral wording while the reveal is pending. Full terms should be agreed privately. The downloadable briefs, uploaded brochure and editor label are specific to this sponsorship campaign and must be reviewed separately before switching campaigns.

For release run npm run build and npm test. After building, node tests/events.mjs checks public pages and downloads on Linux Chromium.
