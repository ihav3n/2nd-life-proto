export function createScene(root) {
  const panels = new Map([...root.querySelectorAll('[data-scene-panel]')]
    .map((panel) => [panel.dataset.scenePanel, panel]));
  let current;
  let backdrop;

  function paint() {
    root.dataset.view = current;
    for (const [name, panel] of panels) {
      panel.hidden = name !== current && name !== backdrop;
      panel.inert = name !== current;
    }
  }

  return {
    get current() { return current; },
    show(name, background) {
      if (!panels.has(name) || background && !panels.has(background)) throw new Error('Unknown scene state');
      current = name;
      backdrop = background;
      root.hidden = false;
      paint();
    },
    clearBackdrop(name) {
      if (current !== name || !backdrop) return;
      backdrop = undefined;
      // Preserve the active panel's own busy state during the handoff.
      for (const [key, panel] of panels) if (key !== current) panel.hidden = true;
    },
  };
}
