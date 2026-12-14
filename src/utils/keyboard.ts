const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "button",
  "a[href]",
  "[contenteditable='']",
  "[contenteditable='true']",
  "[role='button']",
  "[role='menuitem']",
  "[role='menuitemcheckbox']",
  "[role='menuitemradio']",
  "[role='option']",
  "[role='slider']",
  "[role='spinbutton']",
  "[role='textbox']",
  "[role='combobox']",
  "[role='listbox']",
].join(",");

/**
 * True when a keyboard event target owns arrow-key behavior.
 *
 * Global shortcuts must not fire while a form control, link, menu item, or
 * focusable widget is active; otherwise ArrowLeft/ArrowRight can navigate away
 * instead of moving inside the control.
 */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(INTERACTIVE_SELECTOR)) return true;
  const tabIndex = target.getAttribute("tabindex");
  return tabIndex !== null && Number(tabIndex) >= 0;
}

/** Structural subset of KeyboardEvent the shortcut guards need. */
export interface ShortcutEventLike {
  isComposing?: boolean;
  keyCode?: number;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: EventTarget | null;
}

/**
 * True while an IME composition is in progress. Global shortcuts must never
 * fire mid-composition: the confirming keystroke belongs to the IME
 * (UT-09). `keyCode 229` is the legacy "composing" sentinel some browsers
 * still send instead of setting `isComposing`.
 */
export function isComposingEvent(event: ShortcutEventLike): boolean {
  return event.isComposing === true || event.keyCode === 229;
}

/** True when Ctrl/Meta/Alt is held — the browser/OS owns those chords. */
export function hasModifierKey(event: ShortcutEventLike): boolean {
  return Boolean(event.ctrlKey || event.metaKey || event.altKey);
}

const EDITABLE_SELECTOR =
  "input, textarea, select, [contenteditable=''], [contenteditable='true']";

/** True when the target is a text-entry surface (typing context). */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return target.closest(EDITABLE_SELECTOR) !== null;
}

/**
 * Shared gate for page-level shortcuts (" / " to focus search, palette
 * openers, menu accelerators): not composing, no browser chords, and not
 * while the user is typing in a field. Interactive-but-not-editable
 * targets (buttons, links) still allow the shortcut.
 */
export function shouldHandleGlobalShortcut(event: ShortcutEventLike): boolean {
  return (
    !isComposingEvent(event) &&
    !hasModifierKey(event) &&
    !isEditableTarget(event.target ?? null)
  );
}
