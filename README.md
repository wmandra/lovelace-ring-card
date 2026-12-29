# Ring Card

[![CI](https://github.com/wmandra/lovelace-ring-card/actions/workflows/ci.yml/badge.svg)](https://github.com/wmandra/lovelace-ring-card/actions/workflows/ci.yml)

A Home Assistant card for one or more rings. Each ring shows a sensor against a
minimum and a maximum: a small spaced label, a large light value, and a thin
ring that fills to the value with the unit inside it. There is no card
background by default, so a glass dashboard shows through. It replaces
`ring-tile`.

```yaml
type: custom:ring-card
rings:
  - entity: sensor.flo_shutoff_water_pressure
    name: Pressure
  - entity: sensor.flo_shutoff_water_flow_rate
    name: Flow
    max: 20
  - entity: sensor.incoming_water_temperature
    name: Temperature
```

A card with one ring can skip the list:

```yaml
type: custom:ring-card
entity: sensor.flo_shutoff_water_pressure
```

AI assistance: this card was written with Claude.

## Install

With HACS, add this repository as a custom repository of type Dashboard and
install **Ring Card**. Or copy `lovelace-ring-card.js` into `www/` and add it as
a dashboard resource (`/local/lovelace-ring-card.js`, JavaScript module).

## Options

Card options. A ring can set the ones marked *.

| Option | Default | Description |
| --- | --- | --- |
| `rings` | required | The list of rings. An entry is an entity id or the ring options below. |
| `entity` | none | One ring without a list. |
| `layout` | `vertical` | `vertical` or `horizontal`: how several rings sit. |
| `width` | full width | A number of pixels or a CSS length such as `70%`. Never wider than the space the card is in. |
| `height` | follows the rings | A number of pixels or a CSS length. The card is exactly that tall and anything that does not fit is clipped, never scrolled. |
| `transparent` | `true` | No card background, shadow, border or backdrop filter (so a glass theme does not blur or tint behind it). `false` gives the normal card. |
| `size` | `56` | Ring diameter in pixels. |
| `ring_width` | `4` | Ring thickness in pixels. |
| `sweep` * | `360` | Degrees of the ring. Less than 360 is an open ring; `270` leaves a gap at the bottom. |
| `zero` * | gap at the bottom (open) or the top | Where the ring starts, in degrees clockwise from the top. |
| `terminator` * | `round` | The end of the arc: `none`, `round`, `dot`, `line` or `arrow`. |
| `text_position` | `left` | Where the text sits next to the ring: `left`, `right`, `top` or `bottom`. |
| `icon_position` | `label` | `label` (beside the label), `above` (above the label), `inside` (in the ring) or `none`. A ring shows an icon only when it has an `icon`. |
| `value` | `with_label` | `with_label` (under the label), `center` (in the ring, with the unit) or `none`. |
| `inside` | `unit` | What sits in the ring: `unit`, `icon` or `none`. With `value: center` the ring holds the value instead. When the unit is not in the ring it follows the value. |
| `color` * | theme | Ring color, any CSS color. |
| `tap_action` * | `more-info` | Action for a ring. `none` makes it not clickable. |

Ring options:

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | A sensor, number or input number. |
| `name` | friendly name | The label. An empty name hides it. |
| `icon` | none | `mdi:` icon. |
| `min`, `max` | `0`, `100` | The values at an empty and a full ring. The fill is clamped between them. |
| `unit` | the entity's unit | Replaces the unit. `""` shows none. |
| `decimals` | the entity's display precision, then the state's own | Digits after the point. |

A value that is unavailable, unknown or text shows `--` and an empty ring.

## Examples

An open gauge with the value in the middle:

```yaml
type: custom:ring-card
sweep: 270
value: center
size: 84
ring_width: 7
entity: sensor.disk_usage
```

Two rings side by side, text under each:

```yaml
type: custom:ring-card
layout: horizontal
text_position: bottom
rings:
  - entity: sensor.flo_shutoff_water_pressure
    max: 100
  - sensor.flo_shutoff_water_flow_rate
```

## Visual editor

The card options are above the tabs, in collapsible groups: Layout, Rings (the defaults for every ring), Text and Interactions. Each ring has its own numbered tab, with buttons to move it before or after, duplicate it and delete it, and a plus tab to add one. A ring tab has the entity, name and icon, then Scale (`min`, `max`, `unit`, `decimals`), Appearance (`color`, `sweep`, `zero`, `terminator`, which override the card's) and Interactions (`tap_action`). A card written with a single `entity` shows as one ring, and is saved as a `rings` list once you edit it. An empty `name` or `unit` is removed in the editor, so hiding the label or the unit is YAML. The card has a live preview in the card picker, using one numeric sensor.

## Theme variables

`--ring-card-ring-color` (then `--state-sensor-active-color`, then
`--primary-color`), `--ring-card-track-color` (then `--glass-tile-background`),
`--ring-card-background` (used when `transparent: false`),
`--ring-card-label-size` (11px), `--ring-card-value-size` (28px),
`--ring-card-unit-size` (12px) and `--ring-card-gap` (16px, between rings).

## Not built yet

Tick marks, minimum and maximum end labels, a target marker, and a compass ring
for a wind direction. They come in a later release. Until then a wind direction
can use `sweep: 360` with `min: 0`, `max: 360` and the `arrow` terminator.

## Tests

```
python3 tests/test_card.py
```

needs `pip install playwright` and `playwright install chromium`.
