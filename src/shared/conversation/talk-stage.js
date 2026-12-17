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
    if ((!focus && !previous) || transcript.hidden || screen.hidden) return;
    if (screen.hasAttribute('data-composing')) {
      transcript.scrollTop = 0;
      showArchive();
      return;
    }
    const paneHeight = transcript.clientHeight;
    live.style.setProperty('--talk-pane-height', `${paneHeight}px`);
    if (focus) {
      const start = previous ? previous.offsetTop + previous.offsetHeight + 10 : 10;
      const end = paneHeight - 10;
      live.style.setProperty('--talk-focus-room', `${Math.max(1, end - start)}px`);
      const halfHeight = focus.offsetHeight / 2;
      const focusY = parseFloat(getComputedStyle(screen).getPropertyValue('--talk-focus-y')) / 100;
      const wanted = screen.hasAttribute('data-talk-keyboard')
        ? paneHeight / 2
        : screen.clientHeight * focusY - transcript.offsetTop;
      const center = Math.min(end - halfHeight, Math.max(start + halfHeight, wanted));
      live.style.setProperty('--talk-focus-center', `${center}px`);
      screen.style.setProperty('--talk-current-bottom', `${transcript.offsetTop + center + halfHeight}px`);
    }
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

  function present(next, context, { before = snapshot(), fromDraft, recedeDuration = 0, animate = true } = {}) {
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
    const styles = getComputedStyle(screen);
    const ease = styles.getPropertyValue('--dialogue-ease').trim();
    const scene = screen.getBoundingClientRect();

    function fly({ rect, copy }, frames, duration, easing = ease) {
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
      copy.setAttribute('aria-hidden', 'true');
      copy.classList.add('talk-flight');
      copy.style.top = `${rect.top - scene.top}px`;
      copy.style.left = `${rect.left - scene.left}px`;
      copy.style.width = `${rect.width}px`;
      screen.append(copy);
      const flight = copy.animate(frames, { duration, easing, fill: 'both' });
      flight.finished.then(() => copy.remove(), () => copy.remove());
      motion.push(flight);
    }

    for (const [node, source] of before) {
      if (items.includes(node) || node === fromDraft) continue;
      fly(source, [
        { transform: 'none', opacity: .88 },
        { transform: 'translateY(-34px) scale(.86)', opacity: 0 },
      ], 250);
    }

    const travellingDraft = recedeDuration && context && before.get(fromDraft);
    if (travellingDraft) {
      const destination = context.getBoundingClientRect();
      const { rect } = travellingDraft;
      const rise = destination.top + destination.height / 2 - rect.top - rect.height / 2;
      fly(travellingDraft, [
        { transform: 'translateY(0px) perspective(680px) translateZ(0px)', opacity: 1 },
        { transform: `translateY(${rise * .7}px) perspective(680px) translateZ(-460px)`, opacity: .64, offset: .62 },
        { transform: `translateY(${rise}px) perspective(680px) translateZ(-1260px)`, opacity: 0 },
      ], recedeDuration, styles.getPropertyValue('--drop-flight-ease').trim());
    }

    for (const node of items) {
      if (travellingDraft && node === context) {
        motion.push(node.animate([
          { opacity: 0 },
          { opacity: 0, offset: .56 },
          { opacity: 1 },
        ], { duration: recedeDuration, easing: 'linear' }));
        continue;
      }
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
