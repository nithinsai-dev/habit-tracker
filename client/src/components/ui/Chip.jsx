function Chip({ children, selected = false, onClick, className = '', ...props }) {
    const classes = ['ui-chip', selected ? 'ui-chip-selected' : '', className]
        .filter(Boolean)
        .join(' ');

    if (onClick) {
        return (
            <button type="button" className={classes} onClick={onClick} {...props}>
                {children}
            </button>
        );
    }

    return (
        <span className={classes} {...props}>
            {children}
        </span>
    );
}

export default Chip;
