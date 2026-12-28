import { useState } from 'react';

const DAYS_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getBarHeightClass(count, maxVal) {
    if (count <= 0) return 'bar-h-5';
    const pct = Math.round((count / maxVal) * 100);
    const snapped = Math.max(10, Math.min(100, Math.round(pct / 5) * 5));
    return `bar-h-${snapped}`;
}

function AnalyticsChart({ dayOfWeekStats = {}, title = 'Day-of-week pattern' }) {
    const [activeDay, setActiveDay] = useState(null);

    const values = DAYS_ORDER.map((d) => dayOfWeekStats[d] || 0);
    const maxVal = Math.max(...values, 1);
    const totalCheckins = values.reduce((sum, v) => sum + v, 0);

    return (
        <div className="analytics-chart">
            <div className="chart-header">
                <div className="chart-title-group">
                    <h2 className="detail-section-title">{title}</h2>
                    <span className="chart-subtitle">Completions by weekday</span>
                </div>
                <span className="chart-total-pill tabular-nums">
                    {totalCheckins} {totalCheckins === 1 ? 'check-in' : 'check-ins'}
                </span>
            </div>

            <div className="bar-chart">
                {DAYS_ORDER.map((day) => {
                    const count = dayOfWeekStats[day] || 0;
                    const heightClass = getBarHeightClass(count, maxVal);
                    const isActive = activeDay === day;

                    return (
                        <button
                            key={day}
                            type="button"
                            className="chart-col"
                            aria-label={`${day}: ${count} ${count === 1 ? 'check-in' : 'check-ins'}`}
                            onMouseEnter={() => setActiveDay(day)}
                            onMouseLeave={() => setActiveDay(null)}
                            onFocus={() => setActiveDay(day)}
                            onBlur={() => setActiveDay(null)}
                        >
                            <div className="bar-wrapper">
                                {isActive && (
                                    <div className="bar-tooltip tabular-nums">
                                        {count} {count === 1 ? 'check-in' : 'check-ins'}
                                    </div>
                                )}
                                <div
                                    className={`bar-fill ${heightClass} ${
                                        count > 0 ? 'bar-filled' : 'bar-empty'
                                    }`}
                                />
                            </div>
                            <span className={`bar-label ${isActive ? 'bar-label-active' : ''}`}>
                                {day}
                            </span>
                            <span className="bar-count-sub tabular-nums">{count}</span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export default AnalyticsChart;
