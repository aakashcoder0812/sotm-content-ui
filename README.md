# @sotm/content-ui

Shared React components for rendering StockOfTheMonth Core/Regular content — used by both the public site (`stockofthemonth-frontend`) and SOTM Studio's draft-review UI (`sotm-studio/frontend`), so a human approving a draft in Studio sees the exact same component tree that ships live.

Background: `docs/content-rendering-parity-design.md` in the `sotm-studio` repo.

## Components

- `PriceChart` — recharts line chart, range-toggle (1M/6M/1Y/5Y), fed by `Price.history`.
- `PriceTargetTable` — renders `research.priceTarget`.
- `ProseBody` — restricted-subset markdown renderer (headings/bold/italic/lists only) for `research.body`.

## Install

Git dependency, not npm-registry published:

```json
"@sotm/content-ui": "github:aakashcoder0812/sotm-content-ui#main"
```

`npm install` runs this package's own `prepare` script (`tsc`) automatically, compiling `src/` to `dist/` — no build artifacts are committed to this repo.

Consumers also need `src/styles.css`'s CSS variables available (the public site already defines them in its own `globals.css`; other consumers should import `@sotm/content-ui/src/styles.css` once).
