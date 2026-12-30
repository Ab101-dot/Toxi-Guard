# Polish audit (emil-design-eng + review-animations STANDARDS)

Scope: styling and motion only. "Applied" = fixed in the Task 6 commit(s). Line numbers refer to the pre-polish code.

| # | File:line | Issue | Fix | Applied |
| - | --- | --- | --- | --- |
| 1 | `src/index.css:3-6` | No easing tokens; built-in `ease`/`ease-out` too weak | Added `--ease-out`, `--ease-in-out`, `--ease-drawer` to `@theme` (also overrides Tailwind's `ease-out`); default transition 160 ms with the strong ease-out | Yes |
| 2 | `index.css:44-62`, all `transition` classes (27 sites) | Bare Tailwind `transition` animates a broad property list incl. layout-adjacent ones; no explicit properties | Buttons/pressables use `transition-property: background-color, border-color, color, box-shadow, opacity, scale`; the rest use `transition-colors` / `transition-opacity` / `transition-transform`. No `transition: all` and no `ease-in` anywhere | Yes |
| 3 | `index.css:44-54` | No press feedback on buttons | New `pressable` utility: `scale: 0.97` on `:active` (not when disabled), 160 ms ease-out; used by primary/secondary/ghost buttons and header icon buttons, tabs, filter chips, chips, demo-account rows, password toggle, toast dismiss, mobile menu | Yes |
| 4 | `ui.jsx:222`, `index.css:64-70` | Dropdowns used `toast-enter` keyframes (translateY + scale .98), fixed `origin-top-right` even for the left-anchored search panel | `.overlay-panel` now transitions opacity+transform 150 ms from `scale(0.95)` via `@starting-style`; origin top-right, search panel passes `origin-top-left` | Yes |
| 5 | `ui.jsx:186`, `index.css:64-85` | Toast used keyframes (not interruptible), 180 ms | `.toast-enter` is a transform+opacity transition (200 ms ease-out, `translateY(-8px)` start). Stack spacing already uniform (`gap-3`) | Yes |
| 6 | `Drawer.jsx:62-67` | Drawer appeared instantly; scrim popped in | Panel slides from `translateX(100%)` on `--ease-drawer` 280 ms; scrim fades 200 ms | Yes (enter) |
| 7 | `Drawer.jsx`, `ui.jsx` (toasts, `OverlayPanel`) | No exit animation; exit faster than enter requested | Needs deferred unmount (local state or timer before `onClose` / `onDismiss`), which changes behaviour and timing | No (needs behaviour change) |
| 8 | `index.css:72-74,87-95` | `shield-pulse` ran under reduced motion | `animation: none` under `prefers-reduced-motion: reduce` | Yes |
| 9 | `index.css` (new) | No reduced-motion handling at all | Block disables transforms, smooth scroll, shimmer, pressed scale, drawer/nav slide, bar reveal; overlay/toast/drawer/login keep opacity fades | Yes |
| 10 | `feedback.jsx:20` | `animate-pulse` skeleton pulses the whole block (loud) | `.skeleton`: static slate block with a soft sheen sweeping on `translateX` (1.6 s, ease-in-out); no animation under reduced motion | Yes |
| 11 | `LoginPage.jsx:46` | 700 ms `transition` (all-ish properties) | `.login-card`: opacity + `translate` 320 ms ease-out; no blur; opacity-only under reduced motion | Yes |
| 12 | `AppLayout.jsx:111` | Sidebar used bare `transition` | `.nav-drawer`: `translate` 260 ms on `--ease-drawer`, none at `md+` and under reduced motion | Yes |
| 13 | `AppLayout.jsx:~176` | Mobile nav scrim popped in | `.nav-scrim` fades 200 ms | Yes |
| 14 | `AppLayout.jsx:253` | Chevron used bare `transition` | `transition-transform duration-200` | Yes |
| 15 | `PredictionResult.jsx:20-26` | Category bars rendered with no entrance | `.bar-fill` reveals via `clip-path` (240 ms, 30 ms stagger per row, rounded ends intact); none under reduced motion | Yes |
| 16 | `DocumentAnalyzePanel.jsx:32` | Progress animated `width` (layout) | `scaleX` on a full-width fill, 150 ms linear (constant motion). Trade-off: right end of the fill is square inside the rounded track | Yes |
| 17 | `ui.jsx:64`, `CommentsPage.jsx:61`, `AppLayout.jsx:223`, `ui.jsx:284` | Metric values, comment scores, bell badge and unread count lacked `tabular-nums` | Added `tabular-nums` (other numeric cells already had it) | Yes |
| 18 | all `hover:` | Hover motion on touch | None of the hover effects move or scale elements (colour only). Tailwind 4's `hover:` variant is already gated to `(hover: hover)` | Yes (verified, no change needed) |
| 19 | `AnalyzePage.jsx:77`, `FileDropzone.jsx:88`, `HistoryPage.jsx:84,114,186`, `ReportGenerator.jsx:67` | Five different focus treatments (`ring-4 ring-blue-100` is ~1.1:1 on white, fails 3:1) | One `:focus-visible` rule in `@layer base` (2 px blue-600 outline, 2 px offset) for links, buttons, tabs, summaries and tabbable elements; per-site rings removed. Inputs keep `field-control` border + halo | Yes |
| 20 | `AppLayout.jsx:~218` | Notification panel (`w-[24rem]`, right-anchored) rendered 164 px off the left edge at 375 px and overflowed its own content | Below `sm` it spans the header width (`max-sm:left-4 right-4 w-auto`, wrapper `max-sm:static`); inner wrapper `w-full`, header row wraps | Yes (layout fix found during visual pass) |
| 21 | `AnalyzePage.jsx` tabs | Active tab background snaps instead of sliding | Needs measured indicator element or JS; changes markup/behaviour | No |
| 22 | `ui.jsx:174` | `animate-pulse` on `LoadingState` dot | Opacity-only, kept (comprehension aid under reduced motion) | No (intentional) |
| 23 | Spinners (`animate-spin`) | Rotate under reduced motion | Kept: they convey loading state | No (intentional) |
| 24 | Search/keyboard-initiated panels | Search dropdown opens as you type | Entrance is 150 ms from `scale(0.95)`; fast enough not to read as delay | Yes (kept short) |
