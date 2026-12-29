# Design System

## Typography & Palette

- **Fonts:** `Inter` (sans) and `JetBrains Mono` (mono), loaded via Google Fonts in `src/app/layout.tsx`.
- **Palette:** Flat Tailwind semantic palette (Slate canvas/surfaces, Indigo primary accent, Rose reserved for destructive actions and ClaimDesk lost-item tint, Emerald for success).
- **CSS Variables:** Defined in `src/app/globals.css` with `@custom-variant dark (&:where(.dark, .dark *));`.

## Theme Modes

Three global modes controlled by `src/components/ThemeToggle.tsx` and `src/app/layout.tsx`:

- **`light`** — Always light.
- **`dark`** — Always dark.
- **`device`** — Follows `prefers-color-scheme: dark` live.

## UI Conventions

- **Toasts (`src/context/ToastContext.tsx`):** Right-aligned, content-sized, borderless, iconless, swipe-to-dismiss, no close (`×`) button. Pass an explicit `id` option when rapid toggles should replace a toast in-place rather than stack.
- **Character Counters:** Hidden below `85%` of `maxLength`; calm neutral/amber indicator shown only near or over the limit.
- **Notifications Page:** Uses `select-none` so UI chrome text is not accidentally highlighted on mobile.
- **Responsive Layout:** Every screen must support both Light and Dark mode with zero horizontal overflow at `360–412px`.
