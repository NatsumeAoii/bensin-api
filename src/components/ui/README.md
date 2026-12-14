# `src/components/ui/` — design-system primitives (Agent A3)

One import path for shared feedback and display primitives:
`import { Tooltip, useToast, ConfirmDialog, CopyButton, StatusBanner, Skeleton, EmptyState } from "@/components/ui"`.

Legacy components (`WarningBanner`, `EmptyState`, `SkeletonLoader`, the
stale/source banners) remain as thin compatibility wrappers so existing
imports keep working; new code should import from this folder directly.

## Contracts

| Primitive | Contract |
| --- | --- |
| `Tooltip` | APG pattern. Shows on hover **and** focus; stays open over trigger+bubble (WCAG 1.4.13); Escape dismisses without moving focus; merges into existing `aria-describedby`. Never the only home of essential content. |
| `ToastProvider` / `useToast` | Mounted once in `Layout`. `push({message, variant, action, durationMs, assertive})` returns an id. Timers pause on hover/focus. Errors assert, others polite. `useToast` outside a provider is a safe no-op (leaf components stay testable in isolation). |
| `ConfirmDialog` | `role="dialog" aria-modal`, focus trap, Escape cancels, focus returns to the trigger. Labelled by `title`, described by `description`. |
| `CopyButton` | "Copied" state ~2 s, distinct failure state, `copyText` fallback (textarea) for non-secure origins. |
| `copyText(text)` | Single clipboard implementation shared with `ShareButton`. Resolves `true`/`false`, never throws. |
| `StatusBanner` | The one banner system: `warning \| stale \| success \| info \| error`, icon + text (never color alone), optional button `action` and router `linkAction`. |
| `Skeleton` | Variants `card \| table-row \| list \| stat`. Wrapper is `role="status" aria-busy` with a localized `label`; shapes are `aria-hidden` and reserve the real layout box. |
| `EmptyState` | Icon slot, optional `<h2>` title, primary + secondary recovery actions. Every empty state offers at least one next step. |

## Rules for consumers

- All user-facing strings come from `@/i18n` — no hardcoded `aria-label`s.
- Interactive primitives keep ≥44px targets and visible focus rings.
- Destructive confirms use `ConfirmDialog` with `destructive`, or a toast
  with an Undo action — never a bare one-way deletion.
