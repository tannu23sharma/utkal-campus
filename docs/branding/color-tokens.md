# Allowed Color Tokens

Utkal uses a two-tier token architecture: **primitive palette values** mapped to **semantic tokens** (`--bg-*`, `--fg-*`, `--accent-*`, `--border-hairline`) in `frontend/src/index.css`.

## Strict 3-Accent Palette
1. **Primary (`--accent-primary`):** Indigo (`#4f46e5` Light / `#818cf8` Dark) — primary actions, active tabs, links, active bookmarks.
2. **Secondary (`--accent-secondary`):** Rose (`#e11d48` Light / `#fb7185` Dark) — active likes, destructive confirmations.
3. **Tertiary (`--accent-tertiary`):** Emerald (`#059669` Light / `#34d399` Dark) — resolved/success states.

## Semantic Tokens
| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg-canvas` | `#f8fafc` (`slate-50`) | `#020617` (`slate-950`) | Page background |
| `--bg-surface` | `#ffffff` (`white`) | `#0f172a` (`slate-900`) | Inputs, modals, popovers |
| `--fg-primary` | `#0f172a` (`slate-900`) | `#f1f5f9` (`slate-100`) | Primary text & headings |
| `--fg-muted` | `#64748b` (`slate-500`) | `#94a3b8` (`slate-400`) | Timestamps, labels, metadata |
| `--border-hairline` | `rgba(226,232,240,0.7)` | `rgba(30,41,59,0.7)` | `1px` straight dividers |
