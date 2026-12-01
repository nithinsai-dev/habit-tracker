function Row({ children, className = '', ...props }) {
    return (
        <div className={`ui-row ${className}`.trim()} {...props}>
            {children}
        </div>
    );
}

export default Row;
