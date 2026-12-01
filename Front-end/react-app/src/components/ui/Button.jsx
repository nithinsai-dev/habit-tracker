function Button({
    children,
    variant = 'secondary',
    size = 'md',
    type = 'button',
    className = '',
    ...props
}) {
    const classes = ['ui-btn', `ui-btn-${variant}`, `ui-btn-${size}`, className]
        .filter(Boolean)
        .join(' ');

    return (
        <button type={type} className={classes} {...props}>
            {children}
        </button>
    );
}

export default Button;
