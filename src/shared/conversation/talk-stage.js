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
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motion = [];
  function align() {
    if (transcript.hidden || screen.hidden) return;
    const draft = live.querySelector('.talk-draft:not([hidden]) .talk-line');
    if (draft) {
      const length = draft.textContent.length;
      draft.style.fontSize = Math.max(16, 28 - Math.max(0, length - 18) * .14) + 'px';
    }
  }

  function snapshot(nativeDraft) {
    const before = new Map();
    if (reducedMotion.matches || screen.hidden || transcript.hidden) return before;
    for (const node of live.children) {
      if (node.hidden) continue;
      const rect = node.getBoundingClientRect();
      const fontSize = parseFloat(getComputedStyle(node.querySelector('.talk-line')).fontSize);
      before.set(node, { rect, fontSize: fontSize * rect.width / (node.offsetWidth || rect.width), copy: node.cloneNode(true) });
    }
    if (nativeDraft) {
      // The native editor lives in the footer, outside the live region.
      // Capture it before clearing the field so the flight starts at its text.
      const { draft, input } = nativeDraft;
      const rect = input.getBoundingClientRect();
      if (rect.height && rect.width) {
        const style = getComputedStyle(input);
        const copy = document.createElement('div');
        copy.className = 'talk-input-flight';
        copy.textContent = input.value;
        copy.style.height = `${rect.height}px`;
        for (const property of ['color', 'font', 'letter-spacing', 'text-align', 'text-shadow', 'white-space', 'overflow-wrap']) {
          copy.style.setProperty(property, style.getPropertyValue(property));
        }
        before.set(draft, { rect, copy, scrollTop: input.scrollTop });
      }
    }
    return before;
  }

  function present(next, context, { before = snapshot(), fromDraft, recedeDuration = 0, animate = true } = {}) {
    motion.forEach(animation => animation.cancel());
    motion = [];
    const items = [context, next].filter(Boolean);
    if (context) context.dataset.talkRole = 'previous';
    if (next) next.dataset.talkRole = 'focus';
    live.replaceChildren(...items);
    align();
    if (!animate || reducedMotion.matches || transcript.hidden || screen.hidden) return;
    const styles = getComputedStyle(screen);
    const ease = styles.getPropertyValue('--dialogue-ease').trim();
    const scene = screen.getBoundingClientRect();

    function fly({ rect, copy, scrollTop }, frames, duration, easing = ease) {
      copy.removeAttribute('id');
      copy.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      copy.classList.add('talk-flight');
      copy.style.top = `${rect.top - scene.top}px`;
      copy.style.left = `${rect.left - scene.left}px`;
      copy.style.width = `${rect.width}px`;
      screen.append(copy);
      if (scrollTop) copy.scrollTop = scrollTop;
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

    const travellingDraft = recedeDuration && before.get(fromDraft);
    if (travellingDraft) {
      const rise = -travellingDraft.rect.height;
      fly(travellingDraft, [
        { transform: 'translateY(0px) perspective(680px) translateZ(0px)', opacity: 1 },
        { transform: `translateY(${rise * .7}px) perspective(680px) translateZ(-460px)`, opacity: .64, offset: .62 },
        { transform: `translateY(${rise}px) perspective(680px) translateZ(-1260px)`, opacity: 0 },
      ], recedeDuration, styles.getPropertyValue('--drop-flight-ease').trim());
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

  return { align, snapshot, present };
}
