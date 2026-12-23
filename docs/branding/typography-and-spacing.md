# Typography & Spacing

## Single Font Family
Utkal uses a **single sans-serif font family** (`--font-sans: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif`) across all headings, body copy, inputs, floating labels, timestamps, and buttons. No secondary serif, display, or mono font families are used.

## Modular Type Scale (`1.125`–`1.25` Ratio)
| Token | Size | Line Height | Usage |
|---|---|---|---|
| `--text-xs` | `0.75rem` (`12px`) | `1rem` (`16px`) | Timestamps, floating labels, metadata |
| `--text-sm` | `0.875rem` (`14px`) | `1.25rem` (`20px`) | Secondary text, `"Posted by @username"`, inputs |
| `--text-base` | `1rem` (`16px`) | `1.5rem` (`24px`) | Primary body, post content, section titles |
| `--text-lg` | `1.125rem` (`18px`) | `1.75rem` (`28px`) | Detail headings |
| `--text-xl` | `1.25rem` (`20px`) | `1.75rem` (`28px`) | Profile display name |

## Spacing & Gap Scale (`4px` Base Unit)
- **Tight (`gap-1.5` / `6px`, `gap-2` / `8px`):** Icon-to-label, `Name · 2h ago` inline row.
- **Component (`gap-3` / `12px`, `space-y-4` / `16px`):** Form field stacks, comment/reply nesting, hairline divider buffers.
- **Section (`space-y-5` / `20px`, `py-4` / `16px`):** Feed blocks, profile sections, and unboxed form groups.
