import { NavIcon } from './NavIcon.jsx';

export function NavButton({ icon, children, className = '', ...props }) {
  const classes = ['nav-button', !children && 'icon-button', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} {...props}>
      {icon && <NavIcon name={icon} size={children ? 18 : 20} />}
      {children}
    </button>
  );
}
