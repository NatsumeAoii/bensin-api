# Accessibility statement

Pertamindex aims for **WCAG 2.2 AA** conformance for its public pages.

## What is in place

- Semantic landmarks, one `<h1>` per page, and a skip link to main content.
- Visible focus rings on every interactive control in both themes.
- Keyboard operability for menus, dialogs (focus trap, Escape, focus
  return), tooltips (hover + focus, Escape dismisses), and the location
  sheet.
- Status is conveyed with icon + text, never by color alone.
- Loading regions announce themselves with localized `aria-busy` labels;
  errors use `role="alert"`; stale-data notices identify the actual sync
  time.
- `prefers-reduced-motion` disables animation, including chart and
  spinner motion.

## Known gaps

- The price-history chart's data table covers the selected series, but
  series are still distinguished primarily by color (tracked for dashed
  strokes / markers).
- Contrast of the brand orange focus ring in light mode is below the
  3:1 non-text target on white (tracked; dark-mode ring passes).
- English is a client-side locale without separate indexable URLs.

## Feedback

Found an accessibility barrier? Please open an issue at
https://github.com/NatsumeAoii/bensin-api/issues with the page URL and
the assistive technology / browser you used.

Last reviewed: 2026-12-14.
