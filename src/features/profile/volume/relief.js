import { axis } from './heat-field.js';

// Both views project the luminous surface and the wireframe through the same camera.
export function drawRelief(ctx, terrain, camera, phase, grid = 1, guides = true) {
  const { c, s, tilt, lift, cx, cy, scale, w, h, zoom } = camera;
  const project = (x,y,height) => [cx+(x*c-y*s)*scale,cy+((x*s+y*c)*tilt-height*lift)*scale];
  const corner = (i,r,height) => {
    const [x,y] = axis(i);
    return project(x*r,y*r,height);
  };
  const { trace = 1, fill = 1 } = camera;
  function wire(points, opacity, dash = [], delay = 0) {
    if (!grid || trace <= delay) return;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    const segments = (points.length - 1) * (trace - delay) / (1 - delay);
    for (let i = 1; i < points.length; i++) {
      if (i <= segments) {
        ctx.lineTo(...points[i]);
      } else {
        const [x, y] = points[i - 1];
        const fraction = segments - (i - 1);
        ctx.lineTo(x + (points[i][0] - x) * fraction, y + (points[i][1] - y) * fraction);
        break;
      }
    }
    ctx.setLineDash(dash);
    ctx.lineWidth=.85;
    ctx.strokeStyle='rgba(212,224,248,'+opacity*grid+')';
    ctx.stroke();
  }
  ctx.clearRect(0,0,w,h);
  const hex = (r,level) => Array.from({length:7},(_,i)=>corner(i,r,level));
  for (const level of [-.36,-.24,-.12]) wire(hex(1,level),level===-.36 ? .34 : .14, [], -level);
  for (const r of [.33,.66]) wire(hex(r,-.36),.24,[2,4],.5);
  for (let i=0;i<6;i++) {
    wire([project(0,0,-.36),corner(i,1,-.36),corner(i,1,0)],.25,[],.3);
    if (guides) wire([corner(i,1,0),project(...terrain.peak[i])],.38,[2,3]);
  }
  const glow = fill > 0 ? terrain.draw(ctx, camera, phase) : null;
  wire(hex(1,0),.44*(1-zoom));
  return { project, corner, glow };
}
