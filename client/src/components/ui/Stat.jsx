function Stat({ label, value, subtext, icon, accent = false, className = '' }) {
    return (
        <div className={`ui-stat ${className}`.trim()}>
            <span className="ui-stat-label">{label}</span>
            <div className="ui-stat-value-row">
                {icon && <span className="ui-stat-icon" aria-hidden="true">{icon}</span>}
                <span className={`ui-stat-value tabular-nums ${accent ? 'ui-stat-value-accent' : ''}`}>
                    {value}
                </span>
                {subtext && <span className="ui-stat-subtext tabular-nums">{subtext}</span>}
            </div>
        </div>
    );
}

export default Stat;
