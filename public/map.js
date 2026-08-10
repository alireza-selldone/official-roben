/**
 * Results map — the right-hand panel on the explore page.
 *
 * Same mapping stack as the stay page: Leaflet 1.9.4 with OpenStreetMap
 * tiles, loaded once from the page. No second mapping library and no
 * clustering plugin — the clustering here is a few dozen lines of pixel-grid
 * bucketing, which is all this needs and one less CDN dependency to trust.
 *
 * The map instance is created once and then only ever has its marker layer
 * swapped, so paging does not tear the map down and rebuild it.
 */

const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * Cluster cell size in screen pixels.
 *
 * Pins are bucketed by where they land on screen at the current zoom, so two
 * listings merge only when they would actually overlap. At the default eight
 * listings the cities are hundreds of kilometres apart and no two ever share
 * a cell, which is why no cluster forms without `?scale=`. At scale=100 each
 * city is a ~500m knot of 12-13 pins and they merge until you zoom in.
 */
const CELL = 78;

/**
 * A cell only becomes a cluster if its members are also genuinely near each
 * other on the ground — within this many metres of the group's centre.
 *
 * Screen proximity alone is not enough. The eight real listings span Bali to
 * Denver, so fitting them all puts five European cities inside 40 pixels and
 * every one of them in the same cell: clustering on that would hide eight
 * distinct cities behind two bubbles at the default view. The synthetic knots
 * this clustering exists for sit ~500m apart, three orders of magnitude
 * inside this threshold, so they still merge — and still separate on zoom,
 * because the cell test runs first.
 */
const CLUSTER_RADIUS_M = 25000;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));

export function createResultsMap(container, { onHover, hrefFor, priceFor, ratingFor }) {
  if (!window.L) return null;

  const map = window.L.map(container, {
    center: [46, 8],
    zoom: 4,
    /* No minimum zoom. The eight real listings span Bali to Denver and a
       lower bound of 2 cropped the outermost two pins out of the panel —
       every pin visible matters more than filling every pixel with tiles.
       The panel's background is coloured to match the ocean instead, so the
       area beyond the tiles reads as sea rather than as a failed load. */
    zoomControl: true,
    scrollWheelZoom: true,
    attributionControl: true,
  });
  window.L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);

  const layer = window.L.layerGroup().addTo(map);
  let listings = [];
  let markersById = new Map();
  let fitted = false;

  /* ------------------------------------------------------------------------
   * Pins
   * --------------------------------------------------------------------- */

  function priceMarker(listing) {
    const marker = window.L.marker([Number(listing.lat), Number(listing.lng)], {
      icon: window.L.divIcon({
        className: "rb-pin-wrap",
        html: `<span class="rb-price-pin" data-pin="${escapeHtml(listing.id)}">${escapeHtml(priceFor(listing))}</span>`,
        iconSize: [0, 0], // sized by its own content, not by a fixed box
      }),
      riseOnHover: true,
    });

    marker.on("add", () => {
      const element = marker.getElement()?.querySelector("[data-pin]");
      if (!element) return;
      element.addEventListener("mouseenter", () => onHover?.(listing.id));
      element.addEventListener("mouseleave", () => onHover?.(null));
    });

    marker.bindPopup(preview(listing), { className: "rb-preview-popup", closeButton: true, minWidth: 232, maxWidth: 232, offset: [0, -6] });
    return marker;
  }

  function preview(listing) {
    const image = listing.images?.[0];
    const score = ratingFor(listing);
    return `
      <a class="rb-preview" href="${escapeHtml(hrefFor(listing))}">
        ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy" />` : ""}
        <div class="rb-preview-body">
          <b>${escapeHtml(listing.title)}</b>
          <span>${escapeHtml(listing.roomType)} in ${escapeHtml(listing.city)}</span>
          <div class="rb-preview-foot">
            <span><b>${escapeHtml(priceFor(listing))}</b> night</span>
            ${score ? `<span class="rb-preview-score">★ ${score.toFixed(2)}</span>` : ""}
          </div>
        </div>
      </a>`;
  }

  function clusterMarker(members) {
    const lat = members.reduce((total, listing) => total + Number(listing.lat), 0) / members.length;
    const lng = members.reduce((total, listing) => total + Number(listing.lng), 0) / members.length;

    const marker = window.L.marker([lat, lng], {
      icon: window.L.divIcon({
        className: "rb-pin-wrap",
        html: `<span class="rb-cluster-pin">${members.length}</span>`,
        iconSize: [0, 0],
      }),
    });

    /* Expanding a cluster means zooming until its members separate, which the
       grid bucketing then does on its own. */
    marker.on("click", () => {
      const bounds = window.L.latLngBounds(members.map((listing) => [Number(listing.lat), Number(listing.lng)]));
      map.flyToBounds(bounds, { padding: [70, 70], maxZoom: 16, duration: 0.45 });
    });
    return marker;
  }

  /* ------------------------------------------------------------------------
   * Clustering
   *
   * Bucket by where each pin lands on screen at the current zoom. Cheap,
   * dependency-free, and it re-evaluates on every zoom, so a knot of pins
   * separates naturally as you go in.
   * --------------------------------------------------------------------- */

  /** True when every member sits within CLUSTER_RADIUS_M of the group centre. */
  function isCoLocated(members) {
    const centre = window.L.latLng(
      members.reduce((total, listing) => total + Number(listing.lat), 0) / members.length,
      members.reduce((total, listing) => total + Number(listing.lng), 0) / members.length,
    );
    return members.every((listing) => centre.distanceTo([Number(listing.lat), Number(listing.lng)]) <= CLUSTER_RADIUS_M);
  }

  function draw() {
    layer.clearLayers();
    markersById = new Map();
    if (!listings.length) return;

    const cells = new Map();
    listings.forEach((listing) => {
      const lat = Number(listing.lat);
      const lng = Number(listing.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const point = map.latLngToLayerPoint([lat, lng]);
      const key = `${Math.floor(point.x / CELL)}:${Math.floor(point.y / CELL)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(listing);
    });

    cells.forEach((members) => {
      if (members.length > 1 && isCoLocated(members)) {
        layer.addLayer(clusterMarker(members));
        return;
      }
      /* Either a lone pin, or a cell whose members only look close because
         the map is zoomed out over half the world. Draw them individually. */
      members.forEach((listing) => {
        const marker = priceMarker(listing);
        markersById.set(String(listing.id), marker);
        layer.addLayer(marker);
      });
    });
  }

  function fitToListings() {
    if (!listings.length) return;
    const bounds = window.L.latLngBounds(listings.map((listing) => [Number(listing.lat), Number(listing.lng)]));
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13, animate: false });
    fitted = true;
  }

  map.on("zoomend", draw);

  /* ------------------------------------------------------------------------
   * Public surface
   * --------------------------------------------------------------------- */

  return {
    /**
     * Swap the visible set. The map itself is never rebuilt, so paging costs
     * one marker-layer redraw and nothing flashes.
     *
     * The view only moves when it has to: on the first render, or when not a
     * single pin of the new page would be on screen. Paging through a
     * catalogue spread over the same eight cities should not yank the map
     * around each time.
     */
    show(next) {
      listings = next.filter((listing) => Number.isFinite(Number(listing.lat)) && Number.isFinite(Number(listing.lng)));
      if (!listings.length) return;

      const anyVisible = listings.some((listing) => map.getBounds().contains([Number(listing.lat), Number(listing.lng)]));
      if (!fitted || !anyVisible) fitToListings();
      draw();
    },

    /** Card hover -> pin. Null clears. */
    highlight(id) {
      container.querySelectorAll(".rb-price-pin.is-active").forEach((pin) => pin.classList.remove("is-active"));
      if (id === null || id === undefined) return;
      const marker = markersById.get(String(id));
      marker?.getElement()?.querySelector("[data-pin]")?.classList.add("is-active");
    },

    /**
     * Call once the panel has actually been shown.
     *
     * Below 1180px the panel is `display: none` until the reader opens it, so
     * Leaflet initialises against a 0x0 box and the fit it computed is
     * meaningless — the first open showed one stray tile and no pins.
     * Remeasuring is not enough on its own: the view has to be recomputed
     * against the real size, which is what the re-fit does.
     */
    resize() {
      map.invalidateSize();
      fitToListings();
      draw();
    },
  };
}
