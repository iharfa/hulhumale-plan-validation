# Hulhumalé Plans Validation

Static web tools for the validation workshop on HDC's Urban Development Framework, Urban Development Masterplan and the four sectoral masterplans (Social Development, Transport, Environment, Landscape).

| Page | What it is |
|---|---|
| `/` | **Plan explorer**: vision and plan hierarchy, issue → response flow diagrams, browse, cross-plan search, source check |
| `/cards/` | **Validation cards**: one card per theme, consultation category or focus area, for participants to rate whether each plan responds to the issues raised |

## Content rule

All plan text is extracted from the validation drafts by script and shown word for word. Issues are linked to responses only where the document itself links them, and every link shows its basis. `build/verify.py` checks every text string against the source documents.

## Rebuilding the data

The Word documents are not stored in this repository. With the six `.docx` files in one folder:

```bash
python build/dump.py <docx_folder> <txt_folder>
python build/extract_explorer.py <txt_folder> <docx_folder> data.json
python build/verify.py <txt_folder> data.json
python build/extract.py <txt_folder> <docx_folder> build/data_cards.json
python build/build_cards.py build/data_cards.json cards/cards.json
```

Requires Python 3.9+ and `python-docx`.

## Comments and answers

On claude.ai these pages save comments and card answers through the artifact runtime. That runtime is not available on a normal web host, so this deployment is read-only until a backend is added.
