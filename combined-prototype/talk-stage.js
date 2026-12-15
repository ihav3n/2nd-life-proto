export function makeTalkMessage(speaker, text) {
  const message = document.createElement('div');
  message.className = 'talk-message';
  const author = document.createElement('p');
  author.className = 'talk-author';
  author.textContent = speaker;
  const line = document.createElement('p');
  line.className = 'talk-line';
  line.textContent = text;
  message.append(author, line);
  return message;
}

export function mountTalkStage(screen, transcript) {
  const live = transcript.querySelector('.talk-live');
  const archive = transcript.querySelector('.talk-archive');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motion = [];
  let focus;
  let previous;

  function showArchive() {
    const distance = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight;
    transcript.toggleAttribute('data-reading-history', distance > 14);
  }

  function align(pin = true) {
    const latest = focus ?? previous;
    if (!latest || transcript.hidden || screen.hidden) return;
    if (screen.hasAttribute('data-composing')) {
      transcript.scrollTop = 0;
      showArchive();
      return;
    }
    const halfHeight = latest.offsetHeight / 2;
    const end = transcript.offsetTop + transcript.clientHeight;
    const focusY = parseFloat(getComputedStyle(screen).getPropertyValue('--talk-focus-y')) / 100;
    const wanted = screen.clientHeight * focusY - (focus ? 0 : 68);
    const center = Math.min(wanted, end - halfHeight - 10);
    transcript.style.setProperty('--talk-history-inset', `${end - center - halfHeight}px`);
    transcript.style.setProperty('--talk-history-extent', `${archive?.offsetHeight ?? 0}px`);
    screen.style.setProperty('--talk-current-bottom', `${center + halfHeight}px`);
    if (pin) transcript.scrollTop = transcript.scrollHeight;
    showArchive();
  }

  transcript.addEventListener('scroll', showArchive, { passive: true });
  const geometry = new ResizeObserver(() => align(!transcript.hasAttribute('data-reading-history')));
  geometry.observe(transcript);
  geometry.observe(live);

  function snapshot() {
    const before = new Map();
    if (reducedMotion.matches || screen.hidden || transcript.hidden) return before;
    for (const node of live.children) {
      if (node.hidden) continue;
      const rect = node.getBoundingClientRect();
      const fontSize = parseFloat(getComputedStyle(node.querySelector('.talk-line')).fontSize);
      before.set(node, { rect, fontSize: fontSize * rect.width / (node.offsetWidth || rect.width), copy: node.cloneNode(true) });
    }
    return before;
  }

  function remember(...nodes) {
    for (const node of nodes) {
      if (!node || !archive) continue;
      node.removeAttribute('data-talk-role');
      archive.append(node);
    }
  }

  function present(next, context, { before = snapshot(), fromDraft, animate = true } = {}) {
    motion.forEach(animation => animation.cancel());
    motion = [];
    focus = next;
    previous = context;
    const items = [context, next].filter(Boolean);
    if (context) context.dataset.talkRole = 'previous';
    if (next) next.dataset.talkRole = 'focus';
    live.replaceChildren(...items);
    align();
    if (!animate || reducedMotion.matches || transcript.hidden || screen.hidden) return;
    const ease = getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim();
    const scene = screen.getBoundingClientRect();

    for (const [node, { rect, copy }] of before) {
      if (items.includes(node) || node === fromDraft) continue;
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
      copy.setAttribute('aria-hidden', 'true');
      copy.classList.add('talk-flight');
      copy.style.top = `${rect.top - scene.top}px`;
      copy.style.left = `${rect.left - scene.left}px`;
      copy.style.width = `${rect.width}px`;
      screen.append(copy);
      const flight = copy.animate([
        { transform: 'none', opacity: .88 },
        { transform: 'translateY(-34px) scale(.86)', opacity: 0 },
      ], { duration: 250, easing: ease, fill: 'both' });
      flight.finished.then(() => copy.remove(), () => copy.remove());
      motion.push(flight);
    }

    for (const node of items) {
      const source = before.get(node) ?? (node === context ? before.get(fromDraft) : undefined);
      if (!source) {
        motion.push(node.animate([
          { transform: 'translateY(8px)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ], { duration: 240, easing: ease }));
        continue;
      }
      const rect = node.getBoundingClientRect();
      const x = source.rect.left + source.rect.width / 2 - rect.left - rect.width / 2;
      const y = source.rect.top + source.rect.height / 2 - rect.top - rect.height / 2;
      const size = parseFloat(getComputedStyle(node.querySelector('.talk-line')).fontSize);
      const scale = source.fontSize / size;
      if (Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(scale - 1) < .02) continue;
      motion.push(node.animate([
        { transform: `translate(${x}px, ${y}px) scale(${scale})` },
        { transform: 'none' },
      ], { duration: 420, easing: ease }));
    }
  }

  return { align, snapshot, remember, present };
}
