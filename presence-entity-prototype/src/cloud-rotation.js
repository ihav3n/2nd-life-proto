export const defaultRotation = { enabled: true, axis: 'y', speed: 4 };
export const rotationAxes = [
  { id: 'y', label: 'Вертикальная (Y)' },
  { id: 'x', label: 'Горизонтальная (X)' },
  { id: 'z', label: 'Глубина (Z)' },
  { id: 'all', label: 'Все оси (XYZ)' },
];

const identity = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

// Camera-relative quaternion rotation avoids a pitch limit or gimbal lock
// while inspecting the cloud from its underside and back.
export function createCloudView() {
  const matrix = new Float32Array(identity);
  let quaternion = [0, 0, 0, 1], contact = null;
  const turn = (yaw, pitch) => {
    const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2);
    const sx = Math.sin(pitch / 2), cx = Math.cos(pitch / 2);
    const [a, b, c, d] = quaternion;
    const [x, y, z, w] = [sx * cy, cx * sy, sx * sy, cx * cy];
    quaternion = [d*x+a*w+b*z-c*y, d*y-a*z+b*w+c*x,
      d*z+a*y-b*x+c*w, d*w-a*x-b*y-c*z];
    const length = Math.hypot(...quaternion);
    quaternion = quaternion.map(value => value / length);
    const [qx, qy, qz, qw] = quaternion;
    matrix.set([
      1-2*(qy*qy+qz*qz), 2*(qx*qy+qz*qw), 2*(qx*qz-qy*qw),
      2*(qx*qy-qz*qw), 1-2*(qx*qx+qz*qz), 2*(qy*qz+qx*qw),
      2*(qx*qz+qy*qw), 2*(qy*qz-qx*qw), 1-2*(qx*qx+qy*qy),
    ]);
  };
  return {
    matrix,
    get active() { return contact !== null; },
    get dragging() { return contact?.dragging ?? false; },
    begin(id, x, y, size) {
      if (contact) return false;
      contact = { id, x, y, startX: x, startY: y, size: Math.max(1, size), dragging: false };
      return true;
    },
    move(id, x, y) {
      if (!contact || contact.id !== id) return false;
      if (!contact.dragging && Math.hypot(x-contact.startX, y-contact.startY) < 6) return false;
      contact.dragging = true;
      turn(-(x-contact.x)*Math.PI/contact.size, -(y-contact.y)*Math.PI/contact.size);
      contact.x = x; contact.y = y;
      return true;
    },
    end(id) {
      if (!contact || (id !== undefined && contact.id !== id)) return null;
      const dragged = contact.dragging;
      contact = null;
      return dragged;
    },
    turn,
    reset() { contact = null; quaternion = [0, 0, 0, 1]; matrix.set(identity); },
  };
}

export function parseRotation(value) {
  if (value === undefined) return { ...defaultRotation };
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || typeof value.enabled !== 'boolean' || !rotationAxes.some(axis => axis.id === value.axis)
    || typeof value.speed !== 'number' || !Number.isFinite(value.speed) || value.speed < 0 || value.speed > 60) {
    throw new Error('Некорректные настройки вращения. Выберите другой пресет');
  }
  return { enabled: value.enabled, axis: value.axis, speed: value.speed };
}

export function createCloudRotation() {
  const angles = [0, 0, 0];
  let previous;
  return {
    sample(now, settings = defaultRotation, reduced = false) {
      const dt = previous === undefined ? 0 : Math.max(0, Math.min(.1, (now - previous) / 1000));
      previous = now;
      if (settings.enabled && !reduced) {
        const step=settings.speed*Math.PI/180*dt;
        for(let i=0;i<3;i++){
          const weight=settings.axis==='all'?1/Math.sqrt(3):Number(i==={x:0,y:1,z:2}[settings.axis]);
          angles[i]=(angles[i]+step*weight)%(Math.PI*2);
        }
      }
      return [...angles];
    },
  };
}

export function createCloudRotationUniforms(gl, program) {
  const location = gl.getUniformLocation(program, 'uCloudRotation');
  const viewLocation = gl.getUniformLocation(program, 'uCloudView');
  const rotation = createCloudRotation();
  return (now, settings, reduced, view) => {
    gl.uniform3fv(location, rotation.sample(now, settings, reduced || view?.active));
    gl.uniformMatrix3fv(viewLocation, false, view?.matrix ?? identity);
  };
}
