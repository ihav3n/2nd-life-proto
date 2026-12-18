export const step = Math.PI / 3;
export const axis = i => [Math.sin(i * step), -Math.cos(i * step)];

// Absolute temperature, shared by every portrait. 10–90 is the range
// reachable in the quiz. Keep a little headroom on both ends.
const stops = [
  [20, 17, 55], [48, 45, 146], [105, 60, 209], [181, 55, 158],
  [237, 53, 78], [255, 85, 29], [255, 137, 15], [255, 184, 38],
  [255, 223, 99], [255, 244, 192], [255, 252, 233],
];

export function heatColor(heat) {
  const t = Math.max(0, Math.min(1, heat)) * (stops.length-1);
  const i = Math.min(Math.floor(t), stops.length-2);
  return stops[i].map((value,k) => value + (stops[i+1][k]-value)*(t-i));
}

export function createHeatField(axes) {
  const radius = .62;
  const sources = axes.map(([, , value], i) => {
    const [x,y] = axis(i);
    return { x:x*radius, y:y*radius, score:Math.max(0, Math.min(1, value/100)) };
  });
  const mean = sources.reduce((sum,source) => sum+source.score,0) / sources.length;
  const summit = heat => -.18 + .66*heat;
  const peak = sources.map(({x,y,score}) => [x,y,summit(score)]);

  // Neighbouring vertices of a regular hexagon are one radius apart.
  // End each kernel there, so no neighbour can raise another skill's score.
  function sample(x,y) {
    const center = Math.max(0,1-(x*x+y*y)/(radius*radius))**2;
    let heat = .54*mean*center;
    let weight = center;
    for (const source of sources) {
      const dist = ((x-source.x)**2 + (y-source.y)**2)/(radius*radius);
      const influence = Math.max(0,1-dist)**4;
      heat += source.score * influence;
      weight += influence;
    }
    return heat / Math.max(1,weight);
  }
  return { peak, sample, summit, radius };
}
