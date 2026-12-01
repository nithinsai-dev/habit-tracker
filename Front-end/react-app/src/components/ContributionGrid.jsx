import { useState, useMemo, useEffect } from 'react';
import { Calendar, Check, Snowflake, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import IconButton from './ui/IconButton.jsx';
import { formatEntryNote } from '../utils/habitDisplay.js';

function getHeatmapLevel(entry, isNumeric, targetValue) {
    if (!entry) return 0;
    if (entry.isFreeze) return 2;
    if (!isNumeric) return 5;
    const value = entry.value || 0;
    if (value <= 0) return 0;
    const ratio = value / (targetValue || 1);
    if (ratio >= 1) return 5;
    if (ratio >= 0.75) return 4;
    if (ratio >= 0.5) return 3;
    if (ratio >= 0.25) return 2;
    return 1;
}

const ContributionGrid = ({
    entries = [],
    onComplete,
    frequency = 'daily',
    targetType = 'boolean',
    targetValue = 1,
    unit = '',
}) => {
    const [selectedDay, setSelectedDay] = useState(null);
    const [noteInput, setNoteInput] = useState('');
    const [inspectedDay, setInspectedDay] = useState(null);

    const isNumeric = targetType === 'numeric';
    const today = useMemo(() => new Date(), []);
    const year = today.getFullYear();

    // Map of 'YYYY-MM-DD' => entry
    const entryMap = useMemo(() => {
        const map = new Map();
        entries.forEach((e) => {
            if (!e) return;
            let dStr = e.dateStr;
            if (!dStr && e.date) {
                const d = new Date(e.date);
                if (!isNaN(d.getTime())) {
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const dayNum = String(d.getDate()).padStart(2, '0');
                    dStr = `${y}-${m}-${dayNum}`;
                }
            }
            if (dStr) {
                map.set(dStr, e);
            }
        });
        return map;
    }, [entries]);

    // Build week columns (Sunday -> Saturday) for the current year
    const weeks = useMemo(() => {
        const yearStart = new Date(year, 0, 1);
        const yearEnd = new Date(year, 11, 31);

        const startDate = new Date(yearStart);
        startDate.setDate(yearStart.getDate() - yearStart.getDay());

        const endDate = new Date(yearEnd);
        endDate.setDate(yearEnd.getDate() + (6 - yearEnd.getDay()));

        const dayList = [];
        const current = new Date(startDate);
        const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        while (current <= endDate) {
            const d = new Date(current);
            const curMid = new Date(d.getFullYear(), d.getMonth(), d.getDate());

            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const dayNum = String(d.getDate()).padStart(2, '0');
            const dateStr = `${y}-${m}-${dayNum}`;
            const dayOfWeek = d.getDay();

            const isScheduled =
                !frequency ||
                frequency === 'daily' ||
                (frequency === 'weekdays' && dayOfWeek >= 1 && dayOfWeek <= 5) ||
                (frequency === 'weekends' && (dayOfWeek === 0 || dayOfWeek === 6));

            dayList.push({
                date: d,
                dateStr,
                inYear: d.getFullYear() === year,
                isToday: curMid.getTime() === todayMid.getTime(),
                isFuture: curMid.getTime() > todayMid.getTime(),
                isScheduled,
            });

            current.setDate(current.getDate() + 1);
        }

        const weekColumns = [];
        for (let i = 0; i < dayList.length; i += 7) {
            const weekDays = dayList.slice(i, i + 7);
            const firstOfMonth = weekDays.find((d) => d.inYear && d.date.getDate() === 1);
            weekColumns.push({
                days: weekDays,
                monthLabel: firstOfMonth
                    ? firstOfMonth.date.toLocaleString('default', { month: 'short' })
                    : '',
            });
        }

        return weekColumns;
    }, [year, today, frequency]);

    useEffect(() => {
        if (!selectedDay) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setSelectedDay(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedDay]);

    const formatCellStatus = (day, entry) => {
        const formattedDate = day.date.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });

        if (entry) {
            const cleanNote = formatEntryNote(entry.note);
            if (entry.isFreeze) {
                return `${formattedDate}: 1 freeze${cleanNote ? ` (${cleanNote})` : ''}`;
            }
            if (isNumeric) {
                const count = entry.value || 0;
                const unitSuffix = unit ? ` ${unit}` : '';
                return `${formattedDate}: ${count}/${targetValue}${unitSuffix}${
                    cleanNote ? ` — ${cleanNote}` : ''
                }`;
            }
            return `${formattedDate}: 1 check-in${cleanNote ? ` — ${cleanNote}` : ''}`;
        }

        if (day.isFuture) return `${formattedDate}: Upcoming`;
        if (!day.isScheduled) return `${formattedDate}: Rest day (0 check-ins)`;
        return `${formattedDate}: 0 check-ins`;
    };

    const handleCellClick = (day) => {
        if (!day.inYear || day.isFuture) return;
        const entry = entryMap.get(day.dateStr);
        setSelectedDay(day);
        setNoteInput(formatEntryNote(entry?.note || ''));
    };

    const handleSaveNote = () => {
        if (onComplete && selectedDay) {
            onComplete(noteInput, selectedDay.date);
        }
        setSelectedDay(null);
    };

    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const selectedEntry = selectedDay ? entryMap.get(selectedDay.dateStr) : null;
    const selectedCleanNote = formatEntryNote(selectedEntry?.note || '');

    return (
        <div className="heatmap-container">
            <div className="heatmap-top-bar">
                <div className="heatmap-status-readout tabular-nums" aria-live="polite">
                    {inspectedDay
                        ? formatCellStatus(inspectedDay, entryMap.get(inspectedDay.dateStr))
                        : `${year} activity · select or focus a day to inspect`}
                </div>
                <div className="heatmap-legend" aria-hidden="true">
                    <span className="heatmap-legend-label">Less</span>
                    <span className="heatmap-legend-cell heatmap-level-0" />
                    <span className="heatmap-legend-cell heatmap-level-1" />
                    <span className="heatmap-legend-cell heatmap-level-2" />
                    <span className="heatmap-legend-cell heatmap-level-3" />
                    <span className="heatmap-legend-cell heatmap-level-4" />
                    <span className="heatmap-legend-cell heatmap-level-5" />
                    <span className="heatmap-legend-label">More</span>
                </div>
            </div>

            <div className="heatmap-scroll">
                <div className="heatmap-board">
                    <div className="heatmap-day-labels" aria-hidden="true">
                        <span className="heatmap-month-spacer" />
                        {dayLabels.map((lbl, idx) => (
                            <span key={lbl} className="heatmap-day-label">
                                {idx % 2 === 1 ? lbl : ''}
                            </span>
                        ))}
                    </div>

                    <div className="heatmap-weeks" role="grid" aria-label={`${year} habit heatmap`}>
                        {weeks.map((week, wIdx) => (
                            <div key={wIdx} className="heatmap-week-col" role="row">
                                <span className="heatmap-month-label" aria-hidden="true">
                                    {week.monthLabel}
                                </span>
                                {week.days.map((day) => {
                                    const entry = entryMap.get(day.dateStr);
                                    const level = getHeatmapLevel(entry, isNumeric, targetValue);
                                    const interactive = day.inYear && !day.isFuture;
                                    const label = formatCellStatus(day, entry);

                                    let cellClass = `heatmap-cell heatmap-level-${level}`;
                                    if (!day.inYear) cellClass += ' heatmap-cell-outside';
                                    else if (day.isFuture) cellClass += ' heatmap-cell-future';
                                    else if (!entry && !day.isScheduled) {
                                        cellClass += ' heatmap-cell-rest';
                                    }
                                    if (day.isToday) cellClass += ' heatmap-cell-today';
                                    if (entry?.isFreeze) cellClass += ' heatmap-cell-freeze';

                                    if (!interactive) {
                                        return (
                                            <span
                                                key={day.dateStr}
                                                className={cellClass}
                                                aria-hidden="true"
                                            />
                                        );
                                    }

                                    return (
                                        <button
                                            key={day.dateStr}
                                            type="button"
                                            className={cellClass}
                                            aria-label={label}
                                            title={label}
                                            onMouseEnter={() => setInspectedDay(day)}
                                            onMouseLeave={() => setInspectedDay(null)}
                                            onFocus={() => setInspectedDay(day)}
                                            onBlur={() => setInspectedDay(null)}
                                            onClick={() => handleCellClick(day)}
                                        />
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {selectedDay && (
                <div className="modal-overlay" onClick={() => setSelectedDay(null)}>
                    <div
                        className="modal-card"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="day-inspect-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h3 id="day-inspect-title" className="tabular-nums">
                                {selectedDay.date.toLocaleDateString(undefined, {
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                })}
                            </h3>
                            <IconButton
                                size="sm"
                                variant="ghost"
                                onClick={() => setSelectedDay(null)}
                                aria-label="Close day details"
                            >
                                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                            </IconButton>
                        </div>

                        <div className="modal-body">
                            {selectedEntry ? (
                                <div className="day-entry-details">
                                    <div className="day-status-pill">
                                        {selectedEntry.isFreeze ? (
                                            <Snowflake size={16} strokeWidth={1.5} aria-hidden="true" />
                                        ) : (
                                            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                        )}
                                        <span>
                                            {selectedEntry.isFreeze
                                                ? 'Protected by streak freeze'
                                                : isNumeric
                                                  ? `Logged ${selectedEntry.value || 0} / ${targetValue}${
                                                        unit ? ` ${unit}` : ''
                                                    }`
                                                  : 'Completed on this day'}
                                        </span>
                                    </div>

                                    <div className="day-note-box">
                                        <span className="day-note-label">Note</span>
                                        {selectedCleanNote ? (
                                            <p className="day-note-text">{selectedCleanNote}</p>
                                        ) : (
                                            <p className="day-note-empty">
                                                No reflection note recorded for this check-in.
                                            </p>
                                        )}
                                    </div>

                                    <div className="modal-footer">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setSelectedDay(null)}
                                        >
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            ) : selectedDay.isToday ? (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        handleSaveNote();
                                    }}
                                    className="modal-form"
                                >
                                    <p className="day-prompt-text">
                                        Check off today with an optional note.
                                    </p>

                                    <div className="form-group">
                                        <label htmlFor="modal-note-input">Note (optional)</label>
                                        <textarea
                                            id="modal-note-input"
                                            value={noteInput}
                                            onChange={(e) => setNoteInput(e.target.value)}
                                            placeholder="20-minute session, steady pace..."
                                            rows={3}
                                            autoFocus
                                        />
                                    </div>

                                    <div className="modal-footer">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setSelectedDay(null)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" variant="primary" size="sm">
                                            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Complete today</span>
                                        </Button>
                                    </div>
                                </form>
                            ) : (
                                <div className="day-empty-box">
                                    <Calendar size={20} strokeWidth={1.5} aria-hidden="true" />
                                    <p>No check-in was recorded for this day.</p>
                                    <div className="modal-footer">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setSelectedDay(null)}
                                        >
                                            Close
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ContributionGrid;
