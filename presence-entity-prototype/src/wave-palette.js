// OKLab matrices match the conversion already used by the Fluid color picker.
// Store polar chroma/hue so complementary pigments do not mix through gray.
export function rgbToLch({ r, g, b }) {
  const [red, green, blue] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(.4122214708 * red + .5363325363 * green + .0514459929 * blue);
  const m = Math.cbrt(.2119034982 * red + .6806995451 * green + .1073969566 * blue);
  const s = Math.cbrt(.0883024619 * red + .2817188376 * green + .6299787005 * blue);
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const bLab = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(a, bLab), Math.atan2(bLab, a)];
}

export function prepareWavePalette(colors) {
  const stops = colors.map(rgbToLch);
  // Neutrals borrow the nearest colored stop's hue, avoiding arbitrary red
  // on the way from a white/gray highlight into a saturated pigment.
  for (let i = 0; i < stops.length; i++) {
    if (stops[i][1] < .005) {
      const nearest = stops.map((stop, index) => ({ stop, distance: Math.abs(index - i) }))
        .filter(({ stop }) => stop[1] >= .005).sort((a, b) => a.distance - b.distance)[0];
      stops[i][2] = nearest?.stop[2] ?? 0;
    }
    if (i > 0) {
      const delta = stops[i][2] - stops[i - 1][2];
      stops[i][2] = stops[i - 1][2] + Math.atan2(Math.sin(delta), Math.cos(delta));
    }
  }
  return stops;
}
