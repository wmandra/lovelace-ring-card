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

  static getStubConfig(hass) {
    const id = hass && Object.keys(hass.states).find((e) => e.startsWith("sensor.") && Number.isFinite(Number(hass.states[e].state)));
    return { rings: [{ entity: id || "sensor.example" }] };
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
        .item{--rc-track:var(--ring-card-track-color, var(--glass-tile-background, rgba(127,127,127,.25)));display:flex;align-items:center;gap:12px;min-width:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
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
const CARD_SCHEMA = [
  {
    type: "grid",
    name: "",
    schema: [
      { name: "layout", selector: { select: { mode: "dropdown", options: LAYOUTS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) } } },
      { name: "transparent", selector: { boolean: {} } },
      { name: "width", selector: { text: {} } },
      { name: "height", selector: { text: {} } },
      { name: "size", selector: { number: { min: 16, max: 400, mode: "box", unit_of_measurement: "px" } } },
      { name: "ring_width", selector: { number: { min: 1, max: 100, mode: "box", unit_of_measurement: "px" } } },
      { name: "sweep", selector: { number: { min: 10, max: 360, mode: "box", unit_of_measurement: "°" } } },
      { name: "zero", selector: { number: { min: -360, max: 360, mode: "box", unit_of_measurement: "°" } } },
    ],
  },
  { name: "terminator", selector: { select: { mode: "dropdown", options: TERMINATORS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) } } },
  { name: "text_position", selector: { select: { mode: "dropdown", options: TEXT_POSITIONS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) } } },
  { name: "icon_position", selector: { select: { mode: "dropdown", options: ICON_POSITIONS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) } } },
  { name: "value", selector: { select: { mode: "dropdown", options: VALUE_MODES.map((v) => ({ value: v, label: v.replace("_", " ").replace(/^\w/, (m) => m.toUpperCase()) })) } } },
  { name: "inside", selector: { select: { mode: "dropdown", options: INSIDE_MODES.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) } } },
];

const RING_SCHEMA = [
  { name: "entity", required: true, selector: { entity: { domain: ["sensor", "input_number", "number"] } } },
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  {
    type: "grid",
    name: "",
    schema: [
      { name: "min", selector: { number: { mode: "box" } } },
      { name: "max", selector: { number: { mode: "box" } } },
      { name: "unit", selector: { text: {} } },
      { name: "decimals", selector: { number: { min: 0, max: 6, step: 1, mode: "box" } } },
      { name: "color", selector: { text: {} } },
      { name: "sweep", selector: { number: { min: 10, max: 360, mode: "box", unit_of_measurement: "°" } } },
      { name: "zero", selector: { number: { min: -360, max: 360, mode: "box", unit_of_measurement: "°" } } },
    ],
  },
  { name: "terminator", selector: { select: { mode: "dropdown", options: TERMINATORS.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) } } },
  { name: "tap_action", selector: { ui_action: {} } },
];

const LABELS = {
  ring_width: "Ring width",
  text_position: "Text position",
  icon_position: "Icon position",
  zero: "Zero point (degrees from the top)",
  sweep: "Sweep (degrees)",
  tap_action: "Tap action",
};
const label = (s) => LABELS[s.name] || (s.name || "").replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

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

  _build() {
    this._built = true;
    this.innerHTML = `
      <style>
        ring-card-editor ha-form{display:block;margin-bottom:12px}
        ring-card-editor h3{margin:16px 0 8px;font-size:14px;font-weight:500;color:var(--primary-text-color)}
        ring-card-editor .ring{border:1px solid var(--divider-color);border-radius:8px;padding:12px;margin-bottom:12px}
        ring-card-editor .bar{display:flex;gap:8px;margin:8px 0}
        ring-card-editor button{font:inherit;padding:6px 12px;border-radius:6px;border:1px solid var(--divider-color);background:none;color:var(--primary-text-color);cursor:pointer}
      </style>
      <ha-form class="card"></ha-form>
      <h3>Rings</h3>
      <div class="list"></div>
      <div class="bar"><button class="add">Add a ring</button></div>`;
    const form = this.querySelector("ha-form.card");
    form.computeLabel = label;
    form.schema = CARD_SCHEMA;
    form.addEventListener("value-changed", (e) => {
      e.stopPropagation();
      const next = clean({ ...e.detail.value });
      if (this._config.rings !== undefined) next.rings = this._config.rings;
      else if (this._config.entity !== undefined) next.entity = this._config.entity;
      this._emit(next);
    });
    this.querySelector(".add").addEventListener("click", () => {
      const rings = this._rings();
      rings.push({ entity: "" });
      const { entity, ...rest } = this._config;
      this._emit({ ...rest, rings });
      this._refresh();
    });
  }

  _refresh() {
    const form = this.querySelector("ha-form.card");
    const { rings, entity, ...rest } = this._config;
    form.data = rest;
    if (this._hass) form.hass = this._hass;
    const list = this.querySelector(".list");
    const rs = this._rings();
    // Rebuild the list only when the number of rings changes, so typing keeps its focus.
    if (list.children.length !== rs.length) {
      list.innerHTML = "";
      rs.forEach((_, i) => {
        const box = document.createElement("div");
        box.className = "ring";
        const f = document.createElement("ha-form");
        f.computeLabel = label;
        f.schema = RING_SCHEMA;
        f.addEventListener("value-changed", (e) => {
          e.stopPropagation();
          const cur = this._rings();
          cur[i] = clean({ ...e.detail.value });
          const { entity: _e, ...others } = this._config;
          this._emit({ ...others, rings: cur });
        });
        const bar = document.createElement("div");
        bar.className = "bar";
        const rm = document.createElement("button");
        rm.textContent = "Remove this ring";
        rm.addEventListener("click", () => {
          const cur = this._rings();
          cur.splice(i, 1);
          const { entity: _e, ...others } = this._config;
          this._emit({ ...others, rings: cur });
          this._refresh();
        });
        bar.appendChild(rm);
        box.append(f, bar);
        list.appendChild(box);
      });
    }
    [...list.children].forEach((box, i) => {
      const f = box.querySelector("ha-form");
      f.data = rs[i] || {};
      if (this._hass) f.hass = this._hass;
    });
  }
}

if (!customElements.get("ring-card")) customElements.define("ring-card", RingCard);
if (!customElements.get("ring-card-editor")) customElements.define("ring-card-editor", RingCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "ring-card",
  name: "Ring Card",
  description: "One or more rings showing a sensor against a min and a max, with a label and a large value.",
});
