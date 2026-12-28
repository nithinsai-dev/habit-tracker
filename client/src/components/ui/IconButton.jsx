function IconButton({
    children,
    variant = 'outline',
    size = 'md',
    type = 'button',
    className = '',
    ...props
}) {
    const classes = ['ui-icon-btn', `ui-icon-btn-${variant}`, `ui-icon-btn-${size}`, className]
        .filter(Boolean)
        .join(' ');

    return (
        <button type={type} className={classes} {...props}>
            {children}
        </button>
    );
}

export default IconButton;
