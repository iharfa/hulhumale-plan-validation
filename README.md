# Hulhumalé Plans Validation

Static web tools for the validation workshop on HDC's Urban Development Framework, Urban Development Masterplan and the four sectoral masterplans (Social Development, Transport, Environment, Landscape).

The site is a walkthrough for the public and the institutions consulted:

| Page | What it is |
|---|---|
| `/#home` | **Home**: the plan hierarchy (UDF → Urban Development Masterplan → four sectoral plans) and the steps below |
| `/#told` | **What you told us**: the six sessions and the feedback analysis |
| `/#grouped` | **How it was grouped**: sessions → 7 groups → 20 sub-groups |
| `/#respond` | **How the plans respond**: groups → sub-groups → master plan themes; one plan in detail down to its objectives, strategies or actions |
| `/#overview` | **The plans**: vision and hierarchy, browse and search |
| `/#say` | **Have your say**: validation cards and comments |
| `/cards/` | **Validation cards**: one card per theme, consultation category or focus area, for participants to rate whether each plan responds to the issues raised |

## Content rule

All plan text is extracted from the validation drafts by script and shown word for word. Each plan's own issues are linked to responses only where the document links them. Links for public engagement issues are suggested by the site and labelled by basis (see below). Every link shows its basis. `build/verify.py` checks every text string against the source documents.

## Rebuilding the data

The Word documents are not stored in this repository. With the six `.docx` files in one folder:

```bash
python build/dump.py <docx_folder> <txt_folder>
python build/extract_explorer.py <txt_folder> <docx_folder> data.json
python build/verify.py <txt_folder> data.json
python build/extract.py <txt_folder> <docx_folder> build/data_cards.json
python build/build_cards.py build/data_cards.json cards/cards.json
```

**Replacing one plan.** When only one document has a new version and the others are not to hand, re-extract that plan alone and swap it into `data.json`, then check it, rebuild its cards and re-run the engagement matching:

```bash
python build/dump.py <folder_with_new_docx> <txt_folder>
python build/replace_plan.py TMP <txt_folder> <folder_with_new_docx> "Hulhumale Transport Masterplan.V3.Validation" data.json
python build/verify.py <txt_folder> data.json TMP
python build/compare_feedback.py data.json feedback.json feedback.json
python build/map_udf.py data.json feedback.json
python build/related_feedback.py data.json build/related_terms.json feedback.json
python build/publish_feedback.py feedback.json feedback.public.json
node build/test_store.js
```

For the cards, run `python build/build_cards.py data.json <tmp_cards.json>` and copy only that plan's cards into `cards/cards.json`, so the other plans' cards stay exactly as built from their documents.

The Transport Master Plan was replaced this way with V3 (26 November 2026), and the Landscape Masterplan with the 28 November 2026 Landscape Design Masterplan (30 November 2026), which has four themes (Open green spaces, Urban rewilding, Enhancing pedestrian experience, Green economic activation) and no sub-actions. In V3, Annex 01 maps each of its 33 issues to numbered Chapter 6 actions, so Transport issues now link to named actions.

Engagement data, from `stakeholder engagement, compiled data.xlsx` and the text of `2025.12.29 Engagement feedback analysis.pdf`:

```bash
python build/extract_feedback.py <workbook.xlsx> <analysis_pdf_text.txt> build/feedback_raw.json
python build/compare_feedback.py data.json build/feedback_raw.json feedback.json
python build/group_feedback.py build/grouping.json <workbook.xlsx> feedback.json feedback.json
python build/map_udf.py data.json feedback.json
python build/related_feedback.py data.json build/related_terms.json feedback.json
python build/verify_feedback.py <workbook.xlsx> <analysis_pdf_text.txt> feedback.json
python build/publish_feedback.py feedback.json feedback.public.json
```

**What is public.** `feedback.json` keeps every session note in full for the build scripts and is not deployed (`.vercelignore`). The site loads `feedback.public.json`: sessions, counts, and each collated issue's summary, group and plan links, with no note text, details or proposed solutions. Re-run `publish_feedback.py` after any change to `feedback.json`.

How collated issues link to plans: **plan tags** come from the engagement team's tags on the session notes a collated issue reuses word for word; **documented traces** are feedback wording that a plan's own issue table repeats; **proposed** matches are shared headline words with a plan response; **related content** is found anywhere in a response (including sub-actions, KPIs and outputs) through the word groups in `build/related_terms.json`, for issues with no proposed match in a plan they are tagged to. Only documented traces are stated in a document.

Requires Python 3.9+, `python-docx` and `openpyxl`.

## Comments, answers and facilitation

On claude.ai these pages save through the artifact runtime. On Vercel, `shim.js` provides the same interface backed by `api/store.js`, which stores data in **Neon Postgres** (Vercel Marketplace, free plan, Singapore region) and enforces the access rules:

| Data | Who can read | Who can write |
|---|---|---|
| Comments (explorer) | everyone | anyone can add; only the author can delete theirs; only a facilitator can set status |
| Card answers | everyone (shown by stakeholder group, never by name) | each participant, their own answers only |
| Live card | everyone | facilitator only |

Participants get an anonymous ID kept in their browser. Each collection has a row cap and a byte budget, enforced in the same SQL statement as the write (comments 5,000 rows / 3 MB, card answers 2,000 / 3 MB), so anonymous writers cannot grow a list past what a page can load; a refused write returns 507 `store_full`. After 10 wrong facilitator passcodes from one address in 10 minutes, key checks from that address are refused, except for devices that have already signed in as facilitator (remembered in the internal `_facdev` collection), so participants on the venue network cannot lock the facilitator out. CSV exports prefix cells starting with `= + - @` with `'` so spreadsheets treat them as text. Tests: `node build/test_store.js` and `node build/test_lockout_caps.js`. Facilitators sign in at `/facilitator.html` with the passcode in the `FACILITATOR_KEY` environment variable.

**Setup:** the Neon database is connected to the Vercel project for Production, Preview and Development. The API reads `DATABASE_URL` (or `POSTGRES_URL`) and creates its one table, `hpv_docs(col, id, data jsonb, updated_at)`, on first use. To run locally, `vercel env pull .env.local` (never commit it). Until a database is connected, the site stays read-only and says so.
