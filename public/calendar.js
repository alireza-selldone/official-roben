/**
 * Two-month calendar grid — one implementation, two callers.
 *
 * Built first for the stay page, where it is display-only: it shows the chosen
 * nights and nothing else, because Selldone has no availability model to grey
 * days out against (SELLDONE-GAPS.md, Gap 4). The header's WHEN field renders
 * the same grid and adds selection and hover on top, so the two cannot drift
 * into looking like different calendars.
 *
 * Pure rendering. It holds no state: every call is given the dates to draw and
 * returns markup. Selection lives with whoever is driving it.
 */

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** Local-noon date key, immune to the timezone shifts that bite ISO strings. */
export const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const fromKey = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};

export const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);

export const addMonths = (date, count) => new Date(date.getFullYear(), date.getMonth() + count, 1);

const sameDay = (a, b) => a && b && a.toDateString() === b.toDateString();

/**
 * One month.
 *
 * `hover` draws the provisional range while a second date is being chosen —
 * without it, picking a range is a guess until you release. `minDate` disables
 * everything before it; the header passes today, the stay page passes nothing.
 * `interactive` adds the data attribute the header's click handler reads, and
 * is left off for the stay page so its calendar cannot be clicked at all.
 */
export function monthGrid(monthStart, { checkIn, checkOut, hover, minDate, interactive = false } = {}) {
  const label = monthStart.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const days = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: monthStart.getDay() }, () => "<i></i>");

  /* While only one end is chosen, the hovered day stands in for the other. */
  const provisional = checkIn && !checkOut && hover && hover > checkIn ? hover : checkOut;

  for (let day = 1; day <= days; day += 1) {
    const date = new Date(monthStart.getFullYear(), monthStart.getMonth(), day, 12);
    const disabled = minDate && date < minDate;
    const isEdge = sameDay(date, checkIn) || sameDay(date, checkOut);
    const inRange = checkIn && provisional && date > checkIn && date < provisional;

    const classes = [disabled ? "is-off" : "", isEdge ? "is-edge" : "", inRange ? "is-between" : ""].filter(Boolean).join(" ");
    const attrs = interactive && !disabled ? ` data-date="${dateKey(date)}" tabindex="-1"` : "";
    cells.push(`<i class="${classes}"${attrs}>${day}</i>`);
  }

  return `
    <div class="rb-month">
      <b>${label}</b>
      <div class="rb-month-grid">
        ${WEEKDAYS.map((day) => `<u>${day}</u>`).join("")}
        ${cells.join("")}
      </div>
    </div>`;
}

/** The pair, starting at `from`. */
export function twoMonths(from, options = {}) {
  return `<div class="rb-calendar">${monthGrid(from, options)}${monthGrid(addMonths(from, 1), options)}</div>`;
}
