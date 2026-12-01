function Skeleton({ variant = 'line', className = '' }) {
    return (
        <div
            className={`ui-skeleton ui-skeleton-${variant} ${className}`.trim()}
            aria-hidden="true"
        />
    );
}

export default Skeleton;
