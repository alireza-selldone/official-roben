/**
 * Dismissal and focus behaviour, shared by every transient surface.
 *
 * Written for the mobile price sheet, then reused by "About this space", the
 * reviews dialog and the three header popovers. Anything that opens over the
 * page gets the same contract: Escape closes it, a click outside closes it,
 * Tab cannot walk out of it, and focus returns to whatever opened it.
 *
 * One implementation, so a fifth surface cannot quietly forget a third of it.
 */

export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Visible focus stops, in document order. */
export function focusables(container) {
  return [...container.querySelectorAll(FOCUSABLE)].filter((element) => element.offsetParent !== null);
}

/**
 * Keeps Tab inside `container`. Returns a function that removes it again.
 */
export function trapTab(container) {
  const onKeydown = (event) => {
    if (event.key !== "Tab") return;
    const stops = focusables(container);
    if (!stops.length) return;

    const first = stops[0];
    const last = stops[stops.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  container.addEventListener("keydown", onKeydown);
  return () => container.removeEventListener("keydown", onKeydown);
}

/**
 * Opens a panel as a dismissable surface. Returns `close()`.
 *
 * Listeners are captured at the document so a click anywhere shuts the panel,
 * including on another popover's trigger — which is what lets the three header
 * fields hand off to one another in a single click rather than two.
 */
export function openDismissable({ panel, trigger, onClose, focusFirst = true }) {
  const restoreTo = trigger || document.activeElement;
  const untrap = trapTab(panel);
  let closed = false;

  function close({ restoreFocus = true } = {}) {
    if (closed) return;
    closed = true;
    untrap();
    document.removeEventListener("keydown", onKeydown, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
    onClose?.();
    if (restoreFocus) restoreTo?.focus?.();
  }

  function onKeydown(event) {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
  }

  function onPointerDown(event) {
    if (panel.contains(event.target) || trigger?.contains(event.target)) return;
    /* Focus follows the click rather than snapping back to the field the
       reader has just deliberately left. */
    close({ restoreFocus: false });
  }

  document.addEventListener("keydown", onKeydown, true);
  document.addEventListener("pointerdown", onPointerDown, true);

  if (focusFirst) focusables(panel)[0]?.focus();
  return close;
}
