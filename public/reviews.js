/**
 * Reviews — the score header, category breakdown, distribution, topic chips,
 * the on-page grid and the full modal with search and sort.
 *
 * The review set itself is locally generated (see generated.js for why and for
 * the read-only rule this project works under). What is real here is the
 * number everything is arranged around: the set is built so that its average
 * is exactly the listing's stored guest score, and the topic chips come from
 * the listing's real amenity codes.
 */

import { buildCategories, buildReviews, buildTopics } from "./generated.js";
import { escapeHtml } from "./ui.js";

/**
 * Two laurel branches framing the headline score. Original artwork: a curved
 * stem with filled leaves either side, mirrored for the right-hand branch.
 */
const LAUREL = (side) => `
  <svg class="rb-laurel ${side}" viewBox="0 0 28 64" aria-hidden="true">
    <path class="stem" d="M22 62C10 54 5 42 6 30 7 18 13 8 22 2" />
    <g class="leaves">
      <path d="M20 8c-4-2-8-1-9 3 4 2 8 1 9-3M15.5 15.5c-4.5-1.5-8.5 0-9 4 4.5 1.8 8.5.3 9-4M12 24c-4.5-1-8.5.8-8.5 4.8 4.6 1.4 8.4-.5 8.5-4.8M11 33c-4.5-.4-8 2-7.6 6 4.7.7 8-1.7 7.6-6M12.5 42c-4.3.8-7.2 3.9-6 7.7 4.6-.4 7.2-3.4 6-7.7M16 50.5c-4 1.7-6.2 5.4-4.2 8.8 4.3-1.3 6.3-4.8 4.2-8.8" />
    </g>
  </svg>`;

const STAR_SOLID = '<svg class="rb-mini-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 15 9l7 .7-5.3 4.6 1.6 6.9L12 17.6 5.7 21.2l1.6-6.9L2 9.7 9 9z"/></svg>';

const ICON_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/></svg>';

function starRow(count) {
  return `<span class="rb-stars" aria-label="${count} out of 5">${Array.from({ length: 5 }, (_, index) => (index < count ? STAR_SOLID : STAR_SOLID.replace("rb-mini-star", "rb-mini-star is-off"))).join("")}</span>`;
}

/**
 * `allowClamp` is a request, not a decision: a one-line review has nothing to
 * clamp, and a "Show more" under three visible words reads as broken. The
 * threshold is the point at which a body reliably overflows four lines at the
 * grid's column width.
 */
function reviewCard(review, allowClamp = true) {
  const clamp = allowClamp && review.body.length > 240;
  return `
    <article class="rb-review${clamp ? " is-clamped" : ""}">
      <header>
        <span class="rb-review-avatar">${escapeHtml(review.initial)}</span>
        <div>
          <b>${escapeHtml(review.name)}</b>
          <span>${escapeHtml(review.place)}</span>
        </div>
      </header>
      <div class="rb-review-meta">${starRow(review.star)}<span>·</span><span>${escapeHtml(review.date)}</span><span>·</span><span>${escapeHtml(review.length)}</span></div>
      <p>${escapeHtml(review.body)}</p>
      ${clamp ? '<button type="button" class="rb-review-more" data-expand>Show more</button>' : ""}
    </article>`;
}

function scoreHeader(listing, reviews, categories, topics) {
  const distribution = [5, 4, 3, 2, 1].map((star) => ({ star, share: ((reviews.counts[star] || 0) / reviews.count) * 100 }));

  return `
    <div class="rb-score-hero">
      ${LAUREL("left")}
      <div>
        <div class="rb-score-number">${reviews.average.toFixed(2)}</div>
        <b>Rated highly by guests</b>
      </div>
      ${LAUREL("right")}
    </div>
    <p class="rb-score-lede">Averaged across ${reviews.count} stays in this ${escapeHtml(listing.roomType.toLowerCase())}, on the shop's own five-point scale.</p>

    <div class="rb-stats">
      <div class="rb-stat rb-stat-dist">
        <b>Overall</b>
        ${distribution
          .map(
            (row) => `<div class="rb-dist-row"><span>${row.star}</span><i><b style="width:${row.share.toFixed(1)}%"></b></i></div>`,
          )
          .join("")}
      </div>
      ${categories
        .map(
          (category) => `
        <div class="rb-stat">
          <span class="rb-stat-label">${escapeHtml(category.label)}</span>
          <b class="rb-stat-value">${category.value.toFixed(1)}</b>
          <svg class="rb-stat-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${category.icon}"/></svg>
        </div>`,
        )
        .join("")}
    </div>

    <div class="rb-topics">
      <h3>What guests keep mentioning</h3>
      <div class="rb-topics-row">
        ${topics.map((topic) => `<span class="rb-topic">${escapeHtml(topic.label)}<b>${topic.count}</b></span>`).join("")}
      </div>
    </div>`;
}

/**
 * Renders the section and wires the modal.
 * Returns the generated review set so the caller can reuse the count and
 * average elsewhere on the page (the host card shows both).
 */
export function renderReviews(listing, mount, modal) {
  const reviews = buildReviews(listing);
  if (!reviews.count) return reviews;

  const categories = buildCategories(listing);
  const topics = buildTopics(listing, reviews.count);
  const featured = reviews.items.slice(0, 6);

  mount.innerHTML = `
    <section class="rb-sec" id="reviews">
      ${scoreHeader(listing, reviews, categories, topics)}
      <div class="rb-review-grid">${featured.map((review) => reviewCard(review)).join("")}</div>
      <button type="button" class="rb-btn ghost rb-more" data-all-reviews>Show all ${reviews.count} reviews</button>
    </section>`;

  mount.addEventListener("click", (event) => {
    const expand = event.target.closest("[data-expand]");
    if (expand) {
      expand.closest(".rb-review").classList.remove("is-clamped");
      expand.remove();
    }
  });

  mount.querySelector("[data-all-reviews]").addEventListener("click", () => openModal(listing, reviews, categories, topics, modal));
  return reviews;
}

/* ---------------------------------------------------------------------------
 * Modal
 * ------------------------------------------------------------------------- */

const SORTS = {
  recent: ["Most recent", (a, b) => b.sortKey - a.sortKey],
  relevant: ["Most relevant", (a, b) => b.body.length - a.body.length],
  highest: ["Highest rated", (a, b) => b.star - a.star || b.sortKey - a.sortKey],
  lowest: ["Lowest rated", (a, b) => a.star - b.star || b.sortKey - a.sortKey],
};

function openModal(listing, reviews, categories, topics, modal) {
  const state = { sort: "relevant", query: "" };

  modal.innerHTML = `
    <div class="rb-modal-panel rb-modal-wide" role="dialog" aria-modal="true" aria-label="All reviews">
      <button type="button" class="rb-modal-close" data-close aria-label="Close reviews">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
      <div class="rb-modal-scroll">
        <div class="rb-modal-inner">
          ${scoreHeader(listing, reviews, categories, topics)}
          <div class="rb-reviews-toolbar">
            <b>${reviews.count} reviews</b>
            <div class="rb-toolbar-controls">
              <label class="rb-search-field">
                ${ICON_SEARCH}
                <input type="search" placeholder="Search reviews" data-review-search aria-label="Search reviews" />
              </label>
              <select data-review-sort aria-label="Sort reviews">
                ${Object.entries(SORTS)
                  .map(([key, [label]]) => `<option value="${key}"${key === state.sort ? " selected" : ""}>${label}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="rb-review-grid rb-review-list" data-review-list></div>
        </div>
      </div>
    </div>`;

  const list = modal.querySelector("[data-review-list]");

  const paint = () => {
    const query = state.query.trim().toLowerCase();
    const visible = reviews.items
      .filter((review) => !query || `${review.body} ${review.name} ${review.place}`.toLowerCase().includes(query))
      .sort(SORTS[state.sort][1]);

    list.innerHTML = visible.length
      ? visible.map((review) => reviewCard(review, false)).join("")
      : `<p class="rb-empty">No reviews mention “${escapeHtml(state.query)}”.</p>`;
  };

  modal.querySelector("[data-review-search]").addEventListener("input", (event) => {
    state.query = event.target.value;
    paint();
  });

  modal.querySelector("[data-review-sort]").addEventListener("change", (event) => {
    state.sort = event.target.value;
    paint();
  });

  paint();
  modal.hidden = false;
  document.body.style.overflow = "hidden";
}
