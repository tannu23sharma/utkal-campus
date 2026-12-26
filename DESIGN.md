# Utkal Design System (`DESIGN.md`)

## 1. Unboxed Editorial Layout
- **No decorative card boxes:** Content flows in a single column separated by `1px` straight hairline dividers (`border-hairline`).
- **Borderless navbar & inputs:** All `<input>`, `<textarea>`, `<select>`, and top `<header>` elements have zero borders, outlines, or box-shadows.
- **Announcements:** Use the exact same straight hairline dividers as Posts, with no curved dividers.

## 2. Typography & Hierarchy
- **Mobile-first (`360–412px`):** Zero horizontal overflow (`overflow-x-hidden`, `min-w-0`, `truncate`).
- **Inline timestamps:** Author name and relative timestamp sit inline (`Name · 2h ago`) on both feed cards and detail pages.

## 3. Forms & Inputs
- **Floating labels everywhere except Year fields:** Use `FloatingInput` / `FloatingSelect` for text and select fields; keep Year dialers (`YearDialer`) non-floating.
- **Calm focus states:** No harsh browser outline rings.

## 4. Iconography
- **Solar Icons exclusively** (`@solar-icons/react`):
  - `Linear` for default UI, toolbars, and inactive states.
  - `Bold` (filled) for active Like (`HeartBoldIcon`) and Bookmark (`BookmarkBoldIcon`) states.

## 5. Navigation & Motion
- **Grouped routes:** `/posts/:publicId`, `/resources/:publicId`, `/@:username`, `/me/*`, `/auth/*`.
- **Loop-free smart-back:** `useSmartBack(fallbackPath)` pops genuine in-app history or replaces to the logical parent.
- **Auto-hiding Home tabs:** Hide on scroll down past `56px`, instant reveal (`150ms`) on upward scroll.
- **Custom confirmation modals:** `ConfirmModal` with self-explanatory action buttons (zero `window.confirm`).

## 6. Branding & Color Tokens
See [docs/branding/README.md](docs/branding/README.md), [docs/branding/color-tokens.md](docs/branding/color-tokens.md), and [docs/branding/typography-and-spacing.md](docs/branding/typography-and-spacing.md) for the full branding, color, and typography/spacing token reference.
