import { useEffect, useRef } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';

const options = [
  ['он/его', 'Он / его'],
  ['она/её', 'Она / её'],
  ['они/их', 'Они / их'],
  ['', 'Не указывать'],
];

export function PronounPicker() {
  const trigger = useRef(null);
  const menu = useRef(null);

  function position() {
    const box = trigger.current.getBoundingClientRect();
    const panel = menu.current;
    const viewport = window.visualViewport;
    const top = (viewport?.offsetTop ?? 0) + 8;
    const bottom = top + (viewport?.height ?? innerHeight) - 16;
    // Keep the primary action unobstructed while choosing a pronoun.
    const above = box.top - panel.offsetHeight;
    panel.style.right = Math.max(8, innerWidth - box.right) + 'px';
    panel.style.top = Math.max(top, Math.min(above, bottom - panel.offsetHeight)) + 'px';
  }

  useEffect(() => {
    const viewport = window.visualViewport;
    function reposition() {
      if (menu.current?.matches(':popover-open')) position();
    }
    viewport?.addEventListener('resize', reposition);
    return () => viewport?.removeEventListener('resize', reposition);
  }, []);

  function toggle(event) {
    if (event.newState !== 'open') return;
    position();
    menu.current.querySelector(':checked')?.focus({ preventScroll: true });
  }

  function choose() {
    menu.current.hidePopover();
    trigger.current.focus({ preventScroll: true });
  }

  return (
    <div className="settings-pronouns">
      <button className="settings-row" type="button" ref={trigger} popoverTarget="profile-pronouns">
        <NavIcon name="pronouns" />
        Местоимения
        {options.map(([value, label]) => <span key={value} className="pronoun-value">{label}</span>)}
        <NavIcon name="down" size={17} />
      </button>
      <div id="profile-pronouns" className="pronoun-menu" ref={menu} popover="auto"
        role="radiogroup" aria-label="Местоимения" onToggle={toggle}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            choose();
          }
        }}>
        {options.map(([value, label]) => (
          <label key={value}>
            {label}
            <input name="pronouns" type="radio" value={value} defaultChecked={!value}
              onClick={event => { if (event.detail) choose(); }} />
            <NavIcon name="check" size={18} />
          </label>
        ))}
      </div>
    </div>
  );
}
