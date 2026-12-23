# Project memory

## Product intent & audience

- Vietnamese-language greeting card / e-card builder app ("thiệp"): users design cards in a Studio editor, preview, and publish/share public card links.
- Core flows: Studio (create/edit cards), image upload, background music, publish/save card, public card view page.
- Data layer is Supabase (Postgres + public-read, controlled-write storage bucket for card images and audio).

## Brand personality & voice

- Friendly, warm Vietnamese UI copy; errors phrased politely (e.g., "Không mở được thiệp" instead of raw errors).

## Visual design & UX direction

- UI is dynamically rendered by a self-built rendering engine (`main.js` bootstraps; static drafts `card.html` and `boot.js` removed in favor of dynamic generation).
- Cards are drawn via a canvas rendering engine: photo frame (outer paper border + thin gold double borders + soft shadow) and message card. User feedback favors thin, subtle borders — borders were deliberately reduced (thinner gold lines, smaller paper frame, removed message-card border, softer shadows). Keep decorative framing minimal.
- Music UX: "Nhạc nền" section in Studio with a file-picker button (MP3/audio from device), showing selected filename with a remove button; replaces the old URL-link input.
- UX pattern: never let a missing/failed data connection blank the page — Studio, editing, and preview remain functional; only publish/save and public card view degrade gracefully with friendly error screens.
- Favor defensive async initialization over top-level throwing code.

## Decisions, constraints & rationale

- Upload model: images and music are held as temporary/local previews in Studio and only uploaded to Supabase at publish time ("Xuất bản"). Keeps preview instant; large audio files make publishing slower.
- Architecture: no startup-time dependency on env config; missing `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` no longer crashes the app. Supabase access is async, surfacing errors only where saving/publishing needs it.
- Supabase env vars were lost from the machine; user must reconnect via Bolt's database settings (no values stored in memory). Publishing and public links don't work until reconnected.
- Storage: Supabase bucket — public read, controlled/authenticated write.
- Historical incident: a missing env file once caused an uncaught boot error and white screen; keep boot logic resilient to missing config.

## Open questions & assumptions

- Assume Supabase will be reconnected via Bolt database settings; until then publish/share flows are degraded.
- Audio files may be several MB; no known bucket size limits or compression step yet.
- Not yet inferred: exact card template/design system details, auth mechanism for controlling write access (assumed controlled but unconfirmed).