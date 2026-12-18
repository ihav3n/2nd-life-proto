import { axis } from './heat-field.js';

// Both views project the luminous surface and the wireframe through the same camera.
export function drawRelief(ctx, terrain, camera, phase, grid = 1, guides = true) {
  const { c, s, tilt, lift, cx, cy, scale, w, h, zoom } = camera;
  const project = (x,y,height) => [cx+(x*c-y*s)*scale,cy+((x*s+y*c)*tilt-height*lift)*scale];
  const corner = (i,r,height) => {
    const [x,y] = axis(i);
    return project(x*r,y*r,height);
  };
  function wire(points,opacity,dash=[]) {
    if (!grid) return;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    ctx.setLineDash(dash);
    ctx.lineWidth=.85;
    ctx.strokeStyle='rgba(212,224,248,'+opacity*grid+')';
    ctx.stroke();
  }
  ctx.clearRect(0,0,w,h);
  const hex = (r,level) => Array.from({length:7},(_,i)=>corner(i,r,level));
  for (const level of [-.36,-.24,-.12]) wire(hex(1,level),level===-.36 ? .34 : .14);
  for (const r of [.33,.66]) wire(hex(r,-.36),.24,[2,4]);
  for (let i=0;i<6;i++) {
    wire([project(0,0,-.36),corner(i,1,-.36),corner(i,1,0)],.25);
    if (guides) wire([corner(i,1,0),project(...terrain.peak[i])],.38,[2,3]);
  }
  const glow = terrain.draw(ctx, camera, phase);
  wire(hex(1,0),.44*(1-zoom));
  return { project, corner, wire, glow };
}
