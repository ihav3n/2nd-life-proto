// The case carousel creates native buttons and shares this class list with React.
export function actionButtonClass({ variant = 'primary', compact = false, className = '' } = {}) {
  return ['action-button', variant + '-button', compact && 'compact', className].filter(Boolean).join(' ');
}

export function ActionButton({ variant, compact, type = 'button', className, children, ...props }) {
  return (
    <button type={type} className={actionButtonClass({ variant, compact, className })} {...props}>
      {children}
    </button>
  );
}
