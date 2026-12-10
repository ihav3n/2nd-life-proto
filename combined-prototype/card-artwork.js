export function drawArtworkMosaic(state) {
  if (!state.image.complete || !state.image.naturalWidth) return null;
  const width = state.art.clientWidth;
  const height = state.art.clientHeight;
  if (!width || !height) return null;
  const columns = Math.max(14, Math.round(width / 17));
  const rows = Math.max(18, Math.round(height / 17));
  const mosaic = document.createElement('canvas');
  mosaic.width = columns;
  mosaic.height = rows;
  const mosaicContext = mosaic.getContext('2d');
  const context = state.canvas.getContext('2d');
  if (!mosaicContext || !context) return null;

  const imageRatio = state.image.naturalWidth / state.image.naturalHeight;
  const boxRatio = columns / rows;
  const imageWidth = imageRatio > boxRatio ? columns : rows * imageRatio;
  const imageHeight = imageRatio > boxRatio ? columns / imageRatio : rows;
  mosaicContext.imageSmoothingEnabled = true;
  mosaicContext.drawImage(
    state.image,
    (columns - imageWidth) / 2,
    rows - imageHeight,
    imageWidth,
    imageHeight,
  );

  state.canvas.width = columns;
  state.canvas.height = rows;
  context.imageSmoothingEnabled = false;
  context.drawImage(mosaic, 0, 0);
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const sweep = (x + y) / (columns + rows);
      cells.push({ x, y, revealAt: Math.random() * 0.72 + sweep * 0.28 });
    }
  }

  return { mosaic, cells, columns, rows, context };
}

export function clearArtworkMosaic(state) {
  if (state.frame) cancelAnimationFrame(state.frame);
  state.frame = 0;
  state.canvas.getContext('2d')?.clearRect(0, 0, state.canvas.width, state.canvas.height);
}

export function revealArtworkMosaic(state) {
  clearArtworkMosaic(state);
  const grid = drawArtworkMosaic(state);
  if (!grid) return;

  const duration = 860;
  let startTime = 0;
  const draw = (time) => {
    if (!startTime) startTime = time;
    const progress = Math.min(1, (time - startTime) / duration);
    grid.context.clearRect(0, 0, grid.columns, grid.rows);
    grid.context.imageSmoothingEnabled = false;
    grid.context.drawImage(grid.mosaic, 0, 0);
    grid.context.globalCompositeOperation = 'destination-out';
    grid.cells.forEach(({ x, y, revealAt }) => {
      if (revealAt <= progress) grid.context.clearRect(x, y, 1, 1);
    });
    grid.context.globalCompositeOperation = 'source-over';

    if (progress < 1) state.frame = requestAnimationFrame(draw);
    else {
      grid.context.clearRect(0, 0, grid.columns, grid.rows);
      state.frame = 0;
    }
  };
  state.frame = requestAnimationFrame(draw);
}
