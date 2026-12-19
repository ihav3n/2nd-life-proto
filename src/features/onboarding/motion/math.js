export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const mix = (a, b, amount) => a + (b - a) * amount;

export function ease(a, b, value) {
  const p = clamp((value - a) / (b - a));
  return p * p * (3 - 2 * p);
}
