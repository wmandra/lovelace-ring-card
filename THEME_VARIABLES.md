# Ring card: theme variables

Set these in a theme (under the theme's name in `themes.yaml`) or with card-mod. Each one falls back to the default shown, so you only set what you want to change. An option on the card wins over a theme variable where one is noted.

| Variable | Default | What it does |
| --- | --- | --- |
| `--ring-card-ring-color` | `--state-sensor-active-color`, then `--primary-color` | Color of a ring's arc. A ring's own `color` option wins. |
| `--ring-card-track-color` | `--glass-tile-background` if your theme sets it, else `rgba(127, 127, 127, 0.25)` | Color of the empty part (track) of a ring. `--glass-tile-background` is an older variable name that current themes no longer define. |
| `--ring-card-background` | `--ha-card-background`, then `--card-background-color` | Background of the card when `transparent` is `false`. |
| `--ring-card-gap` | `16px` | Space between rings. |
| `--ring-card-label-size` | `11px` | Font size of a ring's label (its name). |
| `--ring-card-value-size` | `28px` | Font size of the value in the middle of a ring. |
| `--ring-card-unit-size` | `12px` | Font size of the unit next to the value. |

[Back to the README](README.md)
