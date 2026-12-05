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
