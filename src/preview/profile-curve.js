// The initial handles approximate the default glide until the first edit.
const initialHandles = [.25, 0, .28, 1];
const clamp = value => Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;

export function createProfileCurve(container, change) {
  const editor = document.createElement('div');
  editor.className = 'profile-curve';
  editor.innerHTML = `
    <div class="curve-heading">Кривая движения<button type="button">Сбросить кривую</button></div>
    <div class="curve-plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="curve-grid" d="M0 25H100 M0 50H100 M0 75H100 M25 0V100 M50 0V100 M75 0V100"/>
        <path class="curve-guides"/>
        <path class="curve-line"/>
      </svg>
      <button type="button" aria-label="Разгон"></button>
      <button type="button" aria-label="Торможение"></button>
    </div>
    <div class="curve-values"><output></output><output></output></div>`;
  container.append(editor);
  const plot = editor.querySelector('.curve-plot');
  const handles = plot.querySelectorAll('button');
  const values = editor.querySelectorAll('output');
  const reset = editor.querySelector('.curve-heading button');
  reset.onclick = () => change(null);
  let points = initialHandles;

  handles.forEach((handle, i) => {
    const index = i * 2;
    function move(x, y) {
      const updated = points.slice();
      updated[index] = clamp(x);
      updated[index + 1] = clamp(y);
      change(updated);
    }
    handle.onpointerdown = event => {
      if (event.button === 0) handle.setPointerCapture(event.pointerId);
    };
    handle.onpointermove = event => {
      if (!handle.hasPointerCapture(event.pointerId)) return;
      const rect = plot.getBoundingClientRect();
      move((event.clientX - rect.left) / rect.width, (rect.bottom - event.clientY) / rect.height);
    };
    handle.onkeydown = event => {
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[event.key];
      if (!delta) return;
      event.preventDefault();
      const step = event.shiftKey ? .1 : .01;
      move(points[index] + delta[0] * step, points[index + 1] + delta[1] * step);
    };
  });

  return custom => {
    reset.disabled = !custom;
    points = custom ?? initialHandles;
    const [x1, y1, x2, y2] = points.map((n, i) => 100 * (i % 2 ? 1 - n : n));
    editor.querySelector('.curve-guides').setAttribute('d', `M0 100L${x1} ${y1} M100 0L${x2} ${y2}`);
    const path = custom ? `M0 100C${x1} ${y1} ${x2} ${y2} 100 0` :
      Array.from({ length: 51 }, (_, i) => {
        const t = i / 50;
        return `${i ? 'L' : 'M'}${100 * t} ${100 * (1 - t) ** 3.6 * (1 + 3.6 * t)}`;
      }).join(' ');
    editor.querySelector('.curve-line').setAttribute('d', path);
    handles.forEach((handle, i) => {
      const x = points[i * 2], y = points[i * 2 + 1];
      handle.style.left = x * 100 + '%';
      handle.style.top = (1 - y) * 100 + '%';
      const label = handle.getAttribute('aria-label');
      values[i].textContent = `${label} ${x.toFixed(2)}, ${y.toFixed(2)}`;
      handle.title = values[i].textContent;
    });
  };
}
