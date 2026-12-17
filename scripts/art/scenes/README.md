# Blender scenes behind the 3D pieces

Each folder holds the scripts that rendered one group of pages into
`assets/props/`. They ran in Blender 4.5 (Cycles) or plain Python, and they
survive here as source, not as a polished tool: paths point at `./_art-build`,
a scratch folder that does not exist yet, so set them before a rerun.

## Re-render when the content changes

- **The Transcripture book.** `assets/props/transcripture-poster.webp` shows for
  a moment while the live 3D book loads, and it carries the chapter and proverb
  counts as of 2026-12-16. After adding chapters, take it again with
  `transcripture-synchromesh-techne/poster.mjs`, or the old counts flash first.
