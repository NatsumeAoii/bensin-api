/**
 * Tab style shared by the header nav (flat text link, orange underline
 * when active). Kept out of the component files so both `Layout` and
 * `NavDropdown` can share it without a cross-component import cycle.
 */
/**
 * In-section subnav tab style (sticky tab bars under the header, e.g.
 * station families and fuel pages). Smaller text than the header tabs.
 */
export function subnavTabClass({ isActive }: { isActive: boolean }): string {
  const base =
    "relative inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-4 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 after:absolute after:inset-x-4 after:bottom-1 after:h-[2px] after:origin-left after:rounded-full after:bg-orange-600 after:transition-transform after:duration-200 after:ease-out motion-reduce:after:transition-none";
  const active =
    "font-semibold text-stone-900 after:scale-x-100 dark:text-white";
  const inactive =
    "font-medium text-stone-600 after:scale-x-0 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}

export function navTabClass({ isActive }: { isActive: boolean }): string {
  const base =
    "relative inline-flex min-h-[44px] items-center rounded-md px-4 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 after:absolute after:inset-x-4 after:bottom-[7px] after:h-[2px] after:origin-left after:rounded-full after:bg-orange-600 after:transition-transform after:duration-200 after:ease-out motion-reduce:after:transition-none";
  const active =
    "font-semibold text-stone-900 after:scale-x-100 dark:text-white";
  const inactive =
    "font-medium text-stone-600 after:scale-x-0 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white";
  return `${base} ${isActive ? active : inactive}`;
}
