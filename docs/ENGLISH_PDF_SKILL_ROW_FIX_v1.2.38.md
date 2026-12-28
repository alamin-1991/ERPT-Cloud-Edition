# English PDF Skill Row Separation — v1.2.38

The 2027 English school RPT PDF table already has separate physical rows for each skill. The previous parser accumulated all lines until the next week label, causing multiple skill rows to be merged into a single weekly record.

For English subject imports only, the parser now starts a new record when the THEME / TOPIC cell begins with Listening, Speaking, Reading, Writing, Literature, or Language Awareness (with optional numeric skill prefixes). Wrapped continuation lines remain in the current skill record. Week/date metadata is carried across all skill records in that week.

This change is limited to standard school PDF parsing. Non-English subjects retain the existing parser behavior.
