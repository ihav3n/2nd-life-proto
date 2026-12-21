import {
  ArrowBigUp, Backspace, Checkmark, ChevronDown, ChevronLeft, ChevronRight,
  ChevronUp, Cross, Cube, Layers, LightBulb, Mail, Plus, RotateCcw, User,
} from 'iconoteka-react';

const icons = {
  back: ChevronLeft,
  next: ChevronRight,
  up: ChevronUp,
  down: ChevronDown,
  check: Checkmark,
  pronouns: User,
  portrait: Cube,
  cards: Layers,
  close: Cross,
  replay: RotateCcw,
  hint: LightBulb,
  email: Mail,
  plus: Plus,
  backspace: Backspace,
  shift: ArrowBigUp,
};

export function NavIcon({ name, size = 20, filled = false }) {
  const Icon = icons[name];
  return <Icon size={size} weight={size < 18 ? 'regular' : 'light'} variant={filled ? 'fill' : 'stroke'}
    data-icon={name} aria-hidden="true" focusable="false" />;
}

// The carousel and portrait build their controls outside React.
// Clone a mounted SVG so each control can be removed without its own React root.
export function IconTemplates() {
  return (
    <div id="icon-templates" hidden>
      <NavIcon name="plus" size={15} />
      <NavIcon name="down" size={12} />
    </div>
  );
}

export function makeNavIcon(name) {
  return document.querySelector(`#icon-templates [data-icon="${name}"]`).cloneNode(true);
}
