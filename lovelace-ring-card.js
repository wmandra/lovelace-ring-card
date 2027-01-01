// ring-card
// One or more rings, each showing a sensor against a min and a max: a small
// spaced label, a large light value, and a thin ring that fills to the value
// with the unit inside it. Replaces ring-tile.
//
//   type: custom:ring-card
//   rings:
//     - entity: sensor.flo_shutoff_water_pressure
//       name: Pressure
//     - entity: sensor.flo_shutoff_water_flow_rate
//       name: Flow
//       max: 20
//
// A card with one ring can use the ring options at the top level instead:
//
//   type: custom:ring-card
//   entity: sensor.flo_shutoff_water_pressure
//
// Card options (each ring can set the ones marked *):
//   layout: vertical            # vertical | horizontal: how several rings sit
//   width / height              # px or a CSS length; a height clips, never scrolls
//   transparent: true           # false gives the normal card background
//   size: 56                    # ring diameter in px
//   ring_width: 4               # px
//   sweep: 360 *                # degrees; less than 360 is an open ring
//   zero: auto *                # degrees clockwise from the top where the ring
//                               #   starts; open rings default to a gap at the bottom
//   terminator: round *         # none | round | dot | line | arrow
//   text_position: left         # left | right | top | bottom, of the text beside the ring
//   icon_position: label        # label | above | inside | none
//   value: with_label           # with_label | center | none
//   inside: unit                # unit | icon | none, in the ring (value: center
//                               #   puts the value there instead)
//   tap_action                  # default more-info of the ring's entity
// Ring options:
//   entity, name, icon, min (0), max (100), unit, decimals, color, tap_action
//
// Theme variables: --ring-card-ring-color, --ring-card-track-color,
// --ring-card-background (transparent: false), --ring-card-label-size,
// --ring-card-value-size, --ring-card-unit-size, --ring-card-gap.

const LAYOUTS = ["vertical", "horizontal"];
const TERMINATORS = ["none", "round", "dot", "line", "arrow"];
const TEXT_POSITIONS = ["left", "right", "top", "bottom"];
const ICON_POSITIONS = ["label", "above", "inside", "none"];
const VALUE_MODES = ["with_label", "center", "none"];
const INSIDE_MODES = ["unit", "icon", "none"];

const CSS_LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|%|vh|vw|dvh|svh|lvh|vmin|vmax)$/;

function cssSize(value, name) {
  if (value === undefined || value === null || value === "") return null;
  const bad = () =>
    new Error(`ring-card: '${name}' must be a number of pixels or a CSS length such as 120, "50%" or "calc(100% - 20px)".`);
  if (typeof value === "number") {
    if (!(value > 0) || !Number.isFinite(value)) throw bad();
    return `${value}px`;
  }
  if (typeof value !== "string") throw bad();
  const t = value.trim();
  if (/^(?:\d+\.?\d*|\.\d+)$/.test(t)) {
    if (!(Number(t) > 0)) throw bad();
    return `${Number(t)}px`;
  }
  if (CSS_LENGTH.test(t) && parseFloat(t) > 0) return t;
  if (t === "auto") return t;
  if (/^(?:calc|var|min|max|clamp)\(.+\)$/.test(t)) return t;
  throw bad();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function oneOf(value, list, name, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (!list.includes(value)) throw new Error(`ring-card: '${name}' must be one of ${list.join(", ")}.`);
  return value;
}

function finite(value, name, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`ring-card: '${name}' must be a number.`);
  return n;
}

function arcPath(r, start, sweep) {
  const pt = (deg) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  };
  // A full circle cannot be one arc; stop a hair short.
  const span = Math.min(sweep, 359.99);
  const [x1, y1] = pt(start);
  const [x2, y2] = pt(start + span);
  return `M${x1.toFixed(3)} ${y1.toFixed(3)}A${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`;
}

class RingCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  /* The card picker previews the card with one numeric sensor, preferring one in %. */
  static getStubConfig(hass) {
    const states = (hass && hass.states) || {};
    const numeric = Object.keys(states).filter((e) => e.startsWith("sensor.") && Number.isFinite(Number(states[e].state)));
    const pct = numeric.find((e) => states[e].attributes && states[e].attributes.unit_of_measurement === "%");
    return { rings: [{ entity: pct || numeric[0] || "sensor.example" }] };
  }

  static getConfigElement() {
    return document.createElement("ring-card-editor");
  }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("ring-card: invalid configuration");
    const c = { ...config };
    let rings = c.rings;
    if (rings === undefined || rings === null) {
      if (typeof c.entity !== "string") throw new Error("ring-card: give 'rings' (a list) or an 'entity'.");
      rings = [{ entity: c.entity }];
    }
    if (!Array.isArray(rings) || !rings.length) throw new Error("ring-card: 'rings' must be a list with at least one ring.");
    const out = {
      layout: oneOf(c.layout, LAYOUTS, "layout", "vertical"),
      transparent: c.transparent !== false,
      size: finite(c.size, "size", 56),
      ring_width: finite(c.ring_width, "ring_width", 4),
      sweep: finite(c.sweep, "sweep", 360),
      zero: finite(c.zero, "zero", null),
      terminator: oneOf(c.terminator, TERMINATORS, "terminator", "round"),
      text_position: oneOf(c.text_position, TEXT_POSITIONS, "text_position", "left"),
      icon_position: oneOf(c.icon_position, ICON_POSITIONS, "icon_position", "label"),
      value: oneOf(c.value, VALUE_MODES, "value", "with_label"),
      inside: oneOf(c.inside, INSIDE_MODES, "inside", "unit"),
      color: c.color,
      tap_action: c.tap_action,
      _width: cssSize(c.width, "width"),
      _height: cssSize(c.height, "height"),
    };
    if (!(out.size >= 16)) throw new Error("ring-card: 'size' must be at least 16 (pixels).");
    if (!(out.ring_width > 0) || out.ring_width > out.size / 2) throw new Error("ring-card: 'ring_width' must be more than 0 and at most half the size.");
    if (!(out.sweep > 0 && out.sweep <= 360)) throw new Error("ring-card: 'sweep' must be more than 0 and at most 360 (degrees).");
    out.rings = rings.map((entry, i) => {
      const r = typeof entry === "string" ? { entity: entry } : entry;
      if (!r || typeof r.entity !== "string" || !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(r.entity)) {
        throw new Error(`ring-card: ring ${i + 1} needs an 'entity'.`);
      }
      const ring = { ...r };
      ring.min = finite(r.min, `ring ${i + 1} 'min'`, 0);
      ring.max = finite(r.max, `ring ${i + 1} 'max'`, 100);
      if (!(ring.max > ring.min)) throw new Error(`ring-card: ring ${i + 1}: 'max' must be more than 'min'.`);
      if (r.decimals !== undefined && r.decimals !== null && r.decimals !== "") {
        const d = Number(r.decimals);
        if (!Number.isInteger(d) || d < 0 || d > 6) throw new Error(`ring-card: ring ${i + 1}: 'decimals' must be a whole number from 0 to 6.`);
        ring.decimals = d;
      } else delete ring.decimals;
      ring.sweep = finite(r.sweep, `ring ${i + 1} 'sweep'`, out.sweep);
      if (!(ring.sweep > 0 && ring.sweep <= 360)) throw new Error(`ring-card: ring ${i + 1}: 'sweep' must be more than 0 and at most 360.`);
      const zero = finite(r.zero, `ring ${i + 1} 'zero'`, out.zero);
      ring.zero = zero === null ? (ring.sweep < 360 ? 180 + (360 - ring.sweep) / 2 : 0) : zero;
      ring.terminator = oneOf(r.terminator, TERMINATORS, `ring ${i + 1} 'terminator'`, out.terminator);
      ring.color = r.color || out.color;
      ring.tap_action = r.tap_action || out.tap_action;
      return ring;
    });
    this._config = out;
    this._seen = [];
    this._build();
    if (this._hass) this.hass = this._hass;
  }

  getCardSize() {
    const n = this._config ? this._config.rings.length : 1;
    return this._config && this._config.layout === "horizontal" ? 1 : n;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 2, rows: "auto" };
  }

  // --------------------------------------------------------------------- DOM
  _terminatorShape(kind, r, rw) {
    // Drawn at the top of the ring (12 o'clock) and turned to the end of the arc.
    if (kind === "dot") return `<circle cx="50" cy="${50 - r}" r="${(rw * 0.9).toFixed(2)}" fill="var(--rc-color)"/>`;
    if (kind === "line") {
      const h = rw * 1.1;
      return `<line x1="50" y1="${(50 - r - h).toFixed(2)}" x2="50" y2="${(50 - r + h).toFixed(2)}" stroke="var(--rc-color)" stroke-width="${Math.max(2, rw * 0.5).toFixed(2)}" stroke-linecap="round"/>`;
    }
    if (kind === "arrow") {
      const y = 50 - r;
      const a = rw * 1.1;
      return `<path d="M${(50 + a * 1.2).toFixed(2)} ${y.toFixed(2)}L${(50 - a * 0.3).toFixed(2)} ${(y - a).toFixed(2)}L${(50 - a * 0.3).toFixed(2)} ${(y + a).toFixed(2)}Z" fill="var(--rc-color)" stroke="var(--rc-color)" stroke-width="1" stroke-linejoin="round"/>`;
    }
    return "";
  }

  _ringHtml(ring, i) {
    const c = this._config;
    const rw = (c.ring_width * 100) / c.size;
    const bulky = ring.terminator === "dot" || ring.terminator === "line" || ring.terminator === "arrow";
    const r = 50 - (bulky ? rw * 1.2 : rw / 2) - 1;
    const cap = ring.terminator === "round" ? "round" : "butt";
    const d = arcPath(r, ring.zero, ring.sweep);
    return `<div class="ringwrap" style="width:${c.size}px;height:${c.size}px">
      <svg viewBox="0 0 100 100" width="${c.size}" height="${c.size}" aria-hidden="true">
        <path class="track" d="${d}" fill="none" stroke="var(--rc-track)" stroke-width="${rw.toFixed(3)}" stroke-linecap="${cap}"/>
        <path class="fill" d="${d}" pathLength="100" fill="none" stroke="var(--rc-color)" stroke-width="${rw.toFixed(3)}" stroke-linecap="${cap}" stroke-dasharray="0 100" style="opacity:0"/>
        <g class="term" style="transform-origin:50px 50px;transform:rotate(${ring.zero}deg);opacity:0">${this._terminatorShape(ring.terminator, r, rw)}</g>
      </svg>
      <div class="inside"></div>
    </div>`;
  }

  _build() {
    const c = this._config;
    const horizontalText = c.text_position === "left" || c.text_position === "right";
    const items = c.rings
      .map((ring, i) => {
        const icon = ring.icon ? `<ha-icon icon="${esc(ring.icon)}"></ha-icon>` : "";
        const showIcon = icon && c.icon_position !== "none";
        const head = `<div class="head">${showIcon && c.icon_position === "label" ? `<span class="ic">${icon}</span>` : ""}<span class="lab"></span></div>`;
        const above = showIcon && c.icon_position === "above" ? `<span class="ic above">${icon}</span>` : "";
        const text = `<div class="text">${above}${head}${c.value === "with_label" ? '<div class="val"></div>' : ""}</div>`;
        const ringHtml = this._ringHtml(ring, i);
        const parts = c.text_position === "left" || c.text_position === "top" ? [text, ringHtml] : [ringHtml, text];
        return `<div class="item ${horizontalText ? "h" : "v"} tp-${c.text_position}" data-i="${i}" style="--rc-color:${esc(
          ring.color || "var(--ring-card-ring-color, var(--state-sensor-active-color, var(--primary-color)))"
        )}">${parts.join("")}</div>`;
      })
      .join("");
    const size = (v, prop) => (v ? `${prop}:${v};` : "");
    const chrome = c.transparent
      ? "background:transparent;box-shadow:none;border:none;backdrop-filter:none;-webkit-backdrop-filter:none;"
      : "background:var(--ring-card-background, var(--ha-card-background, var(--card-background-color)));";
    this.shadowRoot.innerHTML = `
      <style>
        :host{display:block;${size(c._width, "width")}${c._width ? "max-width:100%;" : ""}${size(c._height, "height")}}
        ha-card{${chrome}box-sizing:border-box;height:${c._height ? "100%" : "auto"};${c._height ? "overflow:hidden;" : ""}padding:0}
        .rings{display:flex;flex-direction:${c.layout === "horizontal" ? "row" : "column"};gap:var(--ring-card-gap,16px);padding:12px 16px;${
          c.layout === "horizontal" ? "justify-content:space-around;" : ""
        }}
        .item{--rc-track:var(--ring-card-track-color, var(--ha-color-fill-neutral-normal-resting, rgba(127,127,127,.25)));display:flex;align-items:center;gap:12px;min-width:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .item.h{justify-content:space-between}
        .item.v{flex-direction:column;text-align:center;gap:6px}
        .item.tp-right .text{text-align:right;align-items:flex-end}
        .item.v .text{align-items:center}
        .rings.hz .item{flex:1}
        .item.none{cursor:default}
        .text{display:flex;flex-direction:column;gap:2px;min-width:0}
        .head{display:flex;align-items:center;gap:6px;min-width:0}
        .ic{display:inline-flex;color:var(--secondary-text-color);--mdc-icon-size:16px}
        .ic.above{--mdc-icon-size:22px}
        .lab{font-size:var(--ring-card-label-size,11px);letter-spacing:.14em;text-transform:uppercase;color:var(--secondary-text-color);
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .lab:empty{display:none}
        .val{font-size:var(--ring-card-value-size,28px);font-weight:300;line-height:1.1;color:var(--primary-text-color);white-space:nowrap}
        .val small{font-size:var(--ring-card-unit-size,12px);color:var(--secondary-text-color);margin-left:3px}
        .ringwrap{position:relative;flex:none}
        svg{display:block}
        .fill{transition:stroke-dasharray .7s ease,opacity .3s}
        .term{transition:transform .7s ease,opacity .3s}
        .inside{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
          font-size:var(--ring-card-unit-size,12px);color:var(--secondary-text-color);line-height:1.1;--mdc-icon-size:calc(${c.size}px * .4)}
        .inside .big{font-size:calc(${c.size}px * .3);font-weight:300;color:var(--primary-text-color)}
        .inside .u{font-size:calc(${c.size}px * .16)}
        @media (prefers-reduced-motion: reduce){.fill,.term{transition:none}}
      </style>
      <ha-card><div class="rings${c.layout === "horizontal" ? " hz" : ""}">${items}</div></ha-card>`;
    this.shadowRoot.querySelectorAll(".item").forEach((el) => {
      const ring = c.rings[Number(el.dataset.i)];
      if (ring.tap_action && ring.tap_action.action === "none") el.classList.add("none");
      el.addEventListener("click", () => this._tap(ring));
    });
  }

  _tap(ring) {
    const tap = ring.tap_action || { action: "more-info" };
    if (tap.action === "none") return;
    this.dispatchEvent(
      new CustomEvent("hass-action", {
        detail: { config: { entity: ring.entity, tap_action: { entity: ring.entity, ...tap } }, action: "tap" },
        bubbles: true,
        composed: true,
      })
    );
  }

  // ------------------------------------------------------------------ update
  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const now = this._config.rings.map((r) => hass.states[r.entity]);
    const changed = !this._seen.length || now.some((st, i) => st !== this._seen[i]);
    this._seen = now;
    if (changed) this._update();
  }

  _decimals(ring, st) {
    if (ring.decimals !== undefined) return ring.decimals;
    const reg = this._hass.entities && this._hass.entities[ring.entity];
    if (reg && Number.isInteger(reg.display_precision)) return reg.display_precision;
    const m = String(st.state).match(/\.(\d+)/);
    return m ? m[1].length : 0;
  }

  _update() {
    const c = this._config;
    const lang = this._hass.locale && this._hass.locale.language;
    c.rings.forEach((ring, i) => {
      const el = this.shadowRoot.querySelector(`.item[data-i="${i}"]`);
      if (!el) return;
      const st = this._hass.states[ring.entity];
      const n = st ? Number(st.state) : NaN;
      const ok = !!st && st.state !== "" && Number.isFinite(n);
      const unit = ring.unit !== undefined ? ring.unit : (st && st.attributes.unit_of_measurement) || "";
      let value = "--";
      if (ok) {
        const d = this._decimals(ring, st);
        value = n.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
      }
      const name = ring.name !== undefined ? ring.name : (st && st.attributes.friendly_name) || ring.entity;
      el.querySelector(".lab").textContent = name;
      const val = el.querySelector(".val");
      if (val) val.innerHTML = `${esc(value)}${c.inside !== "unit" && unit && ok ? `<small>${esc(unit)}</small>` : ""}`;
      const frac = ok ? Math.max(0, Math.min(1, (n - ring.min) / (ring.max - ring.min))) : 0;
      const fill = el.querySelector(".fill");
      fill.style.strokeDasharray = `${(frac * 100).toFixed(3)} 100`;
      fill.style.opacity = frac > 0 ? "1" : "0";
      const term = el.querySelector(".term");
      term.style.transform = `rotate(${(ring.zero + frac * ring.sweep).toFixed(2)}deg)`;
      term.style.opacity = ok && ring.terminator !== "none" ? "1" : "0";
      const inside = el.querySelector(".inside");
      let html = "";
      if (c.value === "center") {
        html = `<span class="big">${esc(value)}</span>${unit && ok ? `<span class="u">${esc(unit)}</span>` : ""}`;
      } else if (c.inside === "unit") {
        html = esc(unit);
      } else if (c.inside === "icon") {
        const icon = ring.icon || (st && st.attributes.icon);
        html = icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : "";
      }
      if (c.icon_position === "inside" && ring.icon && c.value !== "center") html = `<ha-icon icon="${esc(ring.icon)}"></ha-icon>`;
      if (inside.innerHTML !== html) inside.innerHTML = html;
      el.classList.toggle("off", !ok);
    });
  }
}

// -------------------------------------------------------------------- editor
const pick = (name, values, labelOf) => ({
  name,
  selector: { select: { mode: "dropdown", options: values.map((v) => ({ value: v, label: labelOf ? labelOf(v) : v[0].toUpperCase() + v.slice(1) })) } },
});
const degrees = (name, min, max) => ({ name, selector: { number: { min, max, mode: "box", unit_of_measurement: "°" } } });
const group = (name, title, icon, schema) => ({ type: "expandable", name, title, icon, flatten: true, schema });

/* Card options sit above the tabs, in collapsible groups. */
const CARD_SCHEMA = [
  group("layout_group", "Layout", "mdi:view-dashboard-outline", [
    pick("layout", LAYOUTS),
    { name: "transparent", selector: { boolean: {} } },
    { name: "width", selector: { text: {} } },
    { name: "height", selector: { text: {} } },
  ]),
  group("rings_group", "Rings", "mdi:circle-outline", [
    { name: "size", selector: { number: { min: 16, max: 400, mode: "box", unit_of_measurement: "px" } } },
    { name: "ring_width", selector: { number: { min: 1, max: 100, mode: "box", unit_of_measurement: "px" } } },
    degrees("sweep", 10, 360),
    degrees("zero", -360, 360),
    pick("terminator", TERMINATORS),
    { name: "color", selector: { text: {} } },
  ]),
  group("text_group", "Text", "mdi:format-text", [
    pick("text_position", TEXT_POSITIONS),
    pick("icon_position", ICON_POSITIONS),
    pick("value", VALUE_MODES, (v) => v.replace("_", " ").replace(/^\w/, (m) => m.toUpperCase())),
    pick("inside", INSIDE_MODES),
  ]),
  group("interactions_group", "Interactions", "mdi:gesture-tap", [{ name: "tap_action", selector: { ui_action: {} } }]),
];

/* The ring on the selected tab. */
const RING_SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: ["sensor", "input_number", "number"] } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  group("scale_group", "Scale", "mdi:ruler", [
    { name: "min", selector: { number: { mode: "box" } } },
    { name: "max", selector: { number: { mode: "box" } } },
    { name: "unit", selector: { text: {} } },
    { name: "decimals", selector: { number: { min: 0, max: 6, step: 1, mode: "box" } } },
  ]),
  group("appearance_group", "Appearance", "mdi:palette-outline", [
    { name: "color", selector: { text: {} } },
    degrees("sweep", 10, 360),
    degrees("zero", -360, 360),
    pick("terminator", TERMINATORS),
  ]),
  group("interactions_group", "Interactions", "mdi:gesture-tap", [{ name: "tap_action", selector: { ui_action: {} } }]),
];

const LABELS = {
  entity: "Entity",
  ring_width: "Ring width",
  text_position: "Text position",
  icon_position: "Icon position",
  zero: "Zero point (degrees from the top)",
  sweep: "Sweep (degrees)",
  tap_action: "Tap action",
  ring_color: "Ring color",
  inside: "Inside the ring",
  value: "Value",
  decimals: "Decimals",
  min: "Minimum (empty ring)",
  max: "Maximum (full ring)",
  unit: "Unit",
  transparent: "No card background",
};
const label = (s) => LABELS[s.name] || (s.name || "").replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

const CARD_HELP = {
  layout: "How several rings sit. Default: vertical.",
  transparent: "On removes the card background, shadow and border. Default: on.",
  width: "Pixels or a CSS length such as 70%. Default: full width.",
  height: "Pixels or a CSS length. The card is exactly that tall and anything that does not fit is clipped. Default: follows the rings.",
  size: "Ring diameter in pixels. Default: 56.",
  ring_width: "Ring thickness in pixels. Default: 4.",
  sweep: "Degrees of the ring. Less than 360 is an open ring, for example 270. Default: 360.",
  zero: "Where the ring starts, in degrees clockwise from the top. Default: the top, or a gap at the bottom for an open ring.",
  terminator: "The end of the arc. Default: round.",
  color: "Any CSS color. Default: the theme's ring color.",
  text_position: "Where the text sits next to the ring. Default: left.",
  icon_position: "Beside the label, above it, inside the ring or none. A ring shows an icon only when it has one. Default: label.",
  value: "Under the label, in the ring with the unit, or none. Default: with label.",
  inside: "What sits in the ring: the unit, the icon or nothing. With Value in the ring, the value is shown instead. Default: unit.",
  tap_action: "What tapping a ring does. Default: more info of its entity. None makes it not clickable.",
};
const RING_HELP = {
  entity: "A sensor, number or input number.",
  name: "The label. Empty uses the entity's name. To hide the label, set name to an empty string in YAML.",
  icon: "An mdi: icon.",
  min: "The value at an empty ring. Default: 0.",
  max: "The value at a full ring. Default: 100.",
  unit: "Replaces the entity's unit. To show none, set unit to an empty string in YAML.",
  decimals: "Digits after the point. Default: the entity's display precision.",
  color: "Any CSS color. Empty uses the card's color.",
  sweep: "Overrides the card setting for this ring. Empty uses the card's.",
  zero: "Overrides the card setting for this ring. Empty uses the card's.",
  terminator: "Overrides the card setting for this ring. Empty uses the card's.",
  tap_action: "Overrides the card setting for this ring. Empty uses the card's.",
};

function clean(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === "") continue;
    out[k] = v;
  }
  return out;
}

class RingCardEditor extends HTMLElement {
  constructor() {
    super();
    this._built = false;
    this._selected = 0;
  }

  setConfig(config) {
    this._config = config || {};
    if (!this._built) this._build();
    this._refresh();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) return;
    this.querySelectorAll("ha-form").forEach((f) => (f.hass = hass));
  }

  _rings() {
    const c = this._config;
    if (Array.isArray(c.rings)) return c.rings.map((r) => (typeof r === "string" ? { entity: r } : r));
    if (typeof c.entity === "string") return [{ entity: c.entity }];
    return [];
  }

  _emit(config) {
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  /* Write a new ring list, dropping the single-ring shortcut. */
  _setRings(rings, select) {
    const { entity, ...rest } = this._config;
    if (select !== undefined) this._selected = select;
    this._emit({ ...rest, rings });
    this._refresh();
  }

  _build() {
    this._built = true;
    this.innerHTML = `
      <style>
        ring-card-editor ha-form{display:block}
        ring-card-editor ha-form.card{margin-bottom:12px}
        ring-card-editor .tabs{display:flex;align-items:center;border-bottom:1px solid var(--divider-color);overflow-x:auto}
        ring-card-editor .tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;color:var(--secondary-text-color);font:inherit;font-weight:500;padding:12px 16px;cursor:pointer;flex:0 0 auto}
        ring-card-editor .tab.active{color:var(--primary-color);border-bottom-color:var(--primary-color)}
        ring-card-editor .tab.add{margin-left:auto;padding:8px 12px}
        ring-card-editor .toolbar{display:flex;align-items:center;justify-content:flex-end;gap:4px;padding:8px 0;color:var(--secondary-text-color)}
        ring-card-editor .iconbtn{appearance:none;background:none;border:0;border-radius:50%;width:40px;height:40px;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:inherit}
        ring-card-editor .iconbtn:hover{background:var(--secondary-background-color)}
        ring-card-editor .iconbtn[disabled]{opacity:.35;cursor:default;pointer-events:none}
        ring-card-editor .empty{color:var(--secondary-text-color);padding:12px 0}
        ring-card-editor [hidden]{display:none!important}
      </style>
      <ha-form class="card"></ha-form>
      <div class="tabs"></div>
      <div class="toolbar"></div>
      <div class="empty" hidden>No rings yet. Use the plus tab to add one.</div>
      <ha-form class="ring"></ha-form>`;
    const form = this.querySelector("ha-form.card");
    form.computeLabel = label;
    form.computeHelper = (s) => CARD_HELP[s.name];
    form.schema = CARD_SCHEMA;
    form.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      const next = clean({ ...e.detail.value });
      if (this._config.rings !== undefined) next.rings = this._config.rings;
      else if (this._config.entity !== undefined) next.entity = this._config.entity;
      this._emit(next);
    });
    const ring = this.querySelector("ha-form.ring");
    ring.computeLabel = label;
    ring.computeHelper = (s) => RING_HELP[s.name];
    ring.schema = RING_SCHEMA;
    ring.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      const cur = this._rings();
      cur[this._selected] = clean({ ...e.detail.value });
      const { entity: _e, ...others } = this._config;
      this._emit({ ...others, rings: cur });
    });
  }

  _refresh() {
    const form = this.querySelector("ha-form.card");
    const { rings, entity, ...rest } = this._config;
    form.data = rest;
    if (this._hass) form.hass = this._hass;
    const rs = this._rings();
    if (this._selected >= rs.length) this._selected = Math.max(0, rs.length - 1);
    const sel = this._selected;

    const tabs = this.querySelector(".tabs");
    tabs.innerHTML = "";
    rs.forEach((_, i) => {
      const b = document.createElement("button");
      b.className = `tab${i === sel ? " active" : ""}`;
      b.textContent = String(i + 1);
      b.addEventListener("click", () => {
        this._selected = i;
        this._refresh();
      });
      tabs.appendChild(b);
    });
    const add = document.createElement("button");
    add.className = "tab add";
    add.title = "Add a ring";
    add.innerHTML = '<ha-icon icon="mdi:plus"></ha-icon>';
    add.addEventListener("click", () => this._setRings(rs.concat([{ entity: "" }]), rs.length));
    tabs.appendChild(add);

    const bar = this.querySelector(".toolbar");
    bar.innerHTML = "";
    const ringForm = this.querySelector("ha-form.ring");
    ringForm.hidden = !rs.length;
    bar.hidden = !rs.length;
    this.querySelector(".empty").hidden = !!rs.length;
    if (!rs.length) return;
    const btn = (icon, title, cls, action, disabled) => {
      const b = document.createElement("button");
      b.className = `iconbtn ${cls}`;
      b.title = title;
      b.disabled = !!disabled;
      b.innerHTML = `<ha-icon icon="${icon}"></ha-icon>`;
      b.addEventListener("click", action);
      bar.appendChild(b);
    };
    const swap = (to) => {
      const cur = rs.slice();
      [cur[sel], cur[to]] = [cur[to], cur[sel]];
      this._setRings(cur, to);
    };
    btn("mdi:arrow-left", "Move before", "prev", () => swap(sel - 1), sel === 0);
    btn("mdi:arrow-right", "Move after", "next", () => swap(sel + 1), sel === rs.length - 1);
    btn("mdi:content-copy", "Duplicate", "copy", () => {
      const cur = rs.slice();
      cur.splice(sel + 1, 0, { ...rs[sel] });
      this._setRings(cur, sel + 1);
    });
    btn("mdi:delete", "Delete", "delete", () => {
      const cur = rs.slice();
      cur.splice(sel, 1);
      this._setRings(cur, Math.max(0, sel - 1));
    });
    ringForm.data = rs[sel] || {};
    if (this._hass) ringForm.hass = this._hass;
  }
}

if (!customElements.get("ring-card")) customElements.define("ring-card", RingCard);
if (!customElements.get("ring-card-editor")) customElements.define("ring-card-editor", RingCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "ring-card",
  name: "Ring Card",
  description: "One or more rings showing a sensor against a min and a max, with a label and a large value.",
  preview: true,
});
