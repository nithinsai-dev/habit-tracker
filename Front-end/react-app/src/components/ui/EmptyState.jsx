function EmptyState({ icon, title, description, action }) {
    return (
        <div className="ui-empty-state">
            {icon && (
                <div className="ui-empty-icon" aria-hidden="true">
                    {icon}
                </div>
            )}
            <h3 className="ui-empty-title">{title}</h3>
            {description && <p className="ui-empty-desc">{description}</p>}
            {action && <div className="ui-empty-action">{action}</div>}
        </div>
    );
}

export default EmptyState;
