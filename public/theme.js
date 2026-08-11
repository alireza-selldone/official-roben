/**
 * Themes — five warm colourways.
 *
 * WHAT A THEME CHANGES HERE
 * Accent and surface tokens, and nothing else. Fraunces, DM Sans, the bird
 * mark, every spacing, radius and type size are identical across all five,
 * because those are the product's proportions rather than its palette. This is
 * a re-tint, not five sites.
 *
 * WHY ALL FIVE ARE WARM
 * Lodera — the other storefront over this same shop — owns the cool navy end.
 * The two demos exist to look like different products, so Roben stays in the
 * warm half of the wheel: terracotta, olive, clay, brick, and a green with
 * enough yellow in it to sit beside them.
 *
 * WHY THE ATTRIBUTE IS SET TWICE
 * A four-line inline script in the <head> of both documents reads the same key
 * and sets the same attribute. It is duplicated on purpose. A module script is
 * deferred, so applying the theme only from here would paint every page once
 * in the default palette and then repaint — a flash of the wrong brand on
 * every navigation. The inline script runs before first paint; this module
 * owns everything after it.
 *
 * WHY localStorage
 * A theme is a preference, not a session: it should survive a reload and the
 * jump between the explore page and a stay page. It is never sent anywhere —
 * the shop is read-only from this project and a colour choice is nobody's
 * business but the reader's.
 *
 * There is deliberately no colour in this file. The swatch beside each name is
 * painted by CSS keyed on the id, so this table cannot fall out of step with
 * the palette in styles.css.
 */

import { openDismissable } from "./overlay.js";

export const THEME_STORAGE_KEY = "roben:theme";
export const THEME_CHANGE_EVENT = "roben:themechange";

export const THEMES = [
  { id: "terracotta", label: "Terracotta", hint: "Warm clay red — the Roben default" },
  { id: "olive", label: "Olive", hint: "Dry green and cream" },
  { id: "clay", label: "Clay", hint: "Sand and warm ochre" },
  { id: "brick", label: "Brick", hint: "Deep red and rose" },
  { id: "cypress", label: "Cypress", hint: "Muted teal green" },
];

export const DEFAULT_THEME = THEMES[0].id;

const isKnown = (id) => THEMES.some((theme) => theme.id === id);

/** The stored choice, or the default. Never throws. */
export function getTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (isKnown(stored)) return stored;
  } catch {
    /* Private mode or storage disabled. The default is a correct answer, and a
       colour picker is not worth taking a page down for. */
  }
  return DEFAULT_THEME;
}

export function applyTheme(id) {
  const theme = isKnown(id) ? id : DEFAULT_THEME;
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* Unstorable is survivable: the page is already the right colour. */
  }
  document.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme } }));
  return theme;
}

const CARET = '<svg class="rb-theme-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const TICK = '<svg class="rb-theme-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

function switcherMarkup(current) {
  const active = THEMES.find((theme) => theme.id === current) || THEMES[0];

  return `
    <div class="rb-theme">
      <button type="button" class="rb-theme-trigger" data-theme-trigger aria-haspopup="true" aria-expanded="false" aria-label="Colour theme: ${active.label}">
        <span class="rb-theme-dot" data-theme-id="${active.id}" aria-hidden="true"></span>
        <span class="rb-theme-name">${active.label}</span>
        ${CARET}
      </button>
      <div class="rb-theme-panel" data-theme-panel hidden>
        <p class="rb-theme-head" id="rb-theme-head">Colour theme</p>
        <ul aria-labelledby="rb-theme-head">
          ${THEMES.map(
            (theme) => `
            <li>
              <button type="button" class="rb-theme-option" data-theme-option="${theme.id}"${theme.id === current ? ' aria-current="true"' : ""}>
                <span class="rb-theme-dot" data-theme-id="${theme.id}" aria-hidden="true"></span>
                <span class="rb-theme-option-text">
                  <span class="rb-theme-option-label">${theme.label}</span>
                  <span class="rb-theme-option-hint">${theme.hint}</span>
                </span>
                ${TICK}
              </button>
            </li>`,
          ).join("")}
        </ul>
      </div>
    </div>`;
}

/**
 * Renders the switcher into `host` and keeps it in step with the theme.
 *
 * Rebuilt rather than patched on each change: five options is a small enough
 * tree that re-rendering is simpler than reconciling, and it guarantees the
 * tick, the `aria-current`, the trigger label and its `aria-label` can never
 * disagree about which theme is on. Focus is handed back afterwards, because
 * rebuilding destroys whatever held it.
 */
export function renderThemeSwitcher(host) {
  if (!host) return;
  let closePanel = null;

  const paint = (current) => {
    const hadFocus = host.contains(document.activeElement);
    closePanel?.();
    host.innerHTML = switcherMarkup(current);

    const trigger = host.querySelector("[data-theme-trigger]");
    const panel = host.querySelector("[data-theme-panel]");
    if (hadFocus) trigger.focus();

    trigger.addEventListener("click", () => {
      if (closePanel) {
        closePanel();
        return;
      }
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      closePanel = openDismissable({
        panel,
        trigger,
        onClose: () => {
          panel.hidden = true;
          trigger.setAttribute("aria-expanded", "false");
          closePanel = null;
        },
      });
    });

    panel.addEventListener("click", (event) => {
      const option = event.target.closest("[data-theme-option]");
      if (!option) return;
      closePanel?.();
      applyTheme(option.dataset.themeOption);
    });
  };

  paint(getTheme());
  document.addEventListener(THEME_CHANGE_EVENT, (event) => paint(event.detail.theme));
}
