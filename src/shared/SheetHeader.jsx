import { NavButton } from './NavButton.jsx';

export function SheetHeader({
  title,
  titleId,
  titleTag: Title = 'h2',
  focusTitle = false,
  status,
  statusId,
  closeId,
  closeLabel,
  onClose,
  ...gesture
}) {
  return (
    <header className="sheet-header" data-draggable={gesture.onPointerDown ? '' : undefined} {...gesture}>
      <div className="sheet-heading">
        <Title id={titleId} tabIndex={focusTitle ? -1 : undefined}>{title}</Title>
        {status && <p id={statusId} className="sheet-status">{status}</p>}
      </div>
      <NavButton icon="close" id={closeId} aria-label={closeLabel} onClick={onClose} />
    </header>
  );
}
