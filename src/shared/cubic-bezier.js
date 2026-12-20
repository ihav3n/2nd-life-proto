function cubic(t, a, b) {
  const u = 1 - t;
  return 3 * t * u * (u * a + t * b) + t ** 3;
}

export function cubicBezier(x1, y1, x2, y2) {
  // Invert the horizontal (time) coordinate, including vertical handles.
  return time => {
    if (time <= 0 || time >= 1) return time;
    let low = 0, high = 1;
    for (let i = 0; i < 16; i++) {
      const t = (low + high) / 2;
      if (cubic(t, x1, x2) < time) low = t;
      else high = t;
    }
    return cubic((low + high) / 2, y1, y2);
  };
}
