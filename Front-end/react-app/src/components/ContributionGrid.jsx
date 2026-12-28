import { useState, useMemo, useEffect, useRef } from 'react';
import { Calendar, Check, Pencil, Snowflake, Trash2, X } from 'lucide-react';
import Button from './ui/Button.jsx';
import IconButton from './ui/IconButton.jsx';
import { formatEntryNote } from '../utils/habitDisplay.js';
import { formatDateStr, getLocalTodayStr, parseLocalDateStr } from '../utils/dateUtils.js';
import { resolveHabitColor } from '../utils/habitColors.js';

function getHabitHeatmapLevel(entry, isNumeric, targetValue) {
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

function getGlobalHeatmapLevel(count, maxDaily) {
    if (!count || count <= 0) return 0;
    const denom = Math.max(maxDaily, 4);
    const ratio = count / denom;
    if (ratio >= 0.85) return 5;
    if (ratio >= 0.6) return 4;
    if (ratio >= 0.35) return 3;
    if (ratio >= 0.15) return 2;
    return 1;
}

const ContributionGrid = ({
    mode = 'habit',
    entries = [],
    dailyTotals = {},
    color = '#3ECF8E',
    onToggleDate,
    onUpdateProgress,
    onSaveNote,
    frequency = 'daily',
    targetType = 'boolean',
    targetValue = 1,
    unit = '',
    busy = false,
}) => {
    const [selectedDay, setSelectedDay] = useState(null);
    const [noteInput, setNoteInput] = useState('');
    const [valueInput, setValueInput] = useState(1);
    const [inspectedDay, setInspectedDay] = useState(null);
    const scrollContainerRef = useRef(null);

    // On narrow/mobile screens where the 52-week grid scrolls horizontally, start scrolled to the latest weeks
    useEffect(() => {
        const el = scrollContainerRef.current;
        if (el && el.scrollWidth > el.clientWidth) {
            el.scrollLeft = el.scrollWidth;
        }
    }, []);

    const isGlobal = mode === 'global';
    const isNumeric = !isGlobal && targetType === 'numeric';
    const accentColor = resolveHabitColor(color);

    // Derive today freshly so midnight rollover stays accurate across renders
    const todayStr = getLocalTodayStr();
    const todayDate = useMemo(() => parseLocalDateStr(todayStr), [todayStr]);
    const year = todayDate.getFullYear();

    // Map of 'YYYY-MM-DD' => entry (for habit mode)
    const entryMap = useMemo(() => {
        const map = new Map();
        if (isGlobal) return map;
        entries.forEach((e) => {
            if (!e) return;
            const dStr = e.dateStr || (e.date ? formatDateStr(e.date) : '');
            if (dStr) {
                map.set(dStr, e);
            }
        });
        return map;
    }, [entries, isGlobal]);

    const maxGlobalDaily = useMemo(() => {
        if (!isGlobal) return 1;
        const vals = Object.values(dailyTotals || {});
        return vals.length > 0 ? Math.max(...vals, 1) : 1;
    }, [dailyTotals, isGlobal]);

    // Build 52/53 week columns (Sunday -> Saturday) for the current year (GitHub-style layout)
    const weeks = useMemo(() => {
        const yearStart = new Date(year, 0, 1, 12, 0, 0);
        const yearEnd = new Date(year, 11, 31, 12, 0, 0);

        const startDate = new Date(yearStart);
        startDate.setDate(yearStart.getDate() - yearStart.getDay());

        const endDate = new Date(yearEnd);
        endDate.setDate(yearEnd.getDate() + (6 - yearEnd.getDay()));

        const dayList = [];
        const current = new Date(startDate);

        while (current <= endDate) {
            const d = new Date(current);
            const dateStr = formatDateStr(d);
            const dayOfWeek = d.getDay();

            const isScheduled =
                isGlobal ||
                !frequency ||
                frequency === 'daily' ||
                (frequency === 'weekdays' && dayOfWeek >= 1 && dayOfWeek <= 5) ||
                (frequency === 'weekends' && (dayOfWeek === 0 || dayOfWeek === 6));

            dayList.push({
                date: d,
                dateStr,
                inYear: d.getFullYear() === year,
                isToday: dateStr === todayStr,
                isFuture: dateStr > todayStr,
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
    }, [year, todayStr, frequency, isGlobal]);

    useEffect(() => {
        if (!selectedDay) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setSelectedDay(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedDay]);

    const formatCellStatus = (day) => {
        const formattedDate = day.date.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });

        if (isGlobal) {
            if (day.isFuture) return `${formattedDate}: Upcoming`;
            const count = dailyTotals?.[day.dateStr] || 0;
            return `${formattedDate}: ${count} ${count === 1 ? 'habit completed' : 'habits completed'}`;
        }

        const entry = entryMap.get(day.dateStr);
        if (entry) {
            const cleanNote = formatEntryNote(entry.note);
            if (entry.isFreeze) {
                return `${formattedDate}: Streak frozen${cleanNote ? ` (${cleanNote})` : ''}`;
            }
            if (isNumeric) {
                const count = entry.value || 0;
                const unitSuffix = unit ? ` ${unit}` : '';
                return `${formattedDate}: ${count}/${targetValue}${unitSuffix}${
                    cleanNote ? ` — ${cleanNote}` : ''
                }`;
            }
            return `${formattedDate}: Completed${cleanNote ? ` — ${cleanNote}` : ''}`;
        }

        if (day.isFuture) return `${formattedDate}: Upcoming`;
        if (!day.isScheduled) return `${formattedDate}: Rest day (0 check-ins)`;
        return `${formattedDate}: 0 check-ins`;
    };

    const handleCellClick = (day) => {
        if (isGlobal || !day.inYear || day.isFuture) return;
        const entry = entryMap.get(day.dateStr);
        setSelectedDay(day);
        setNoteInput(formatEntryNote(entry?.note || ''));
        setValueInput(entry ? (entry.value ?? targetValue) : targetValue);
    };

    const handleBackfillOrUpdate = async (e) => {
        e.preventDefault();
        if (!selectedDay || busy) return;

        const existing = entryMap.get(selectedDay.dateStr);

        if (isNumeric && onUpdateProgress) {
            await onUpdateProgress(selectedDay.dateStr, Math.max(0, Number(valueInput) || 0), noteInput);
        } else if (existing && onSaveNote) {
            await onSaveNote(selectedDay.dateStr, noteInput);
        } else if (!existing && onToggleDate) {
            await onToggleDate(selectedDay.dateStr, noteInput);
        }
        setSelectedDay(null);
    };

    const handleRemoveEntry = async () => {
        if (!selectedDay || busy) return;
        if (isNumeric && onUpdateProgress) {
            await onUpdateProgress(selectedDay.dateStr, 0, '');
        } else if (onToggleDate) {
            await onToggleDate(selectedDay.dateStr, '');
        }
        setSelectedDay(null);
    };

    const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const selectedEntry = selectedDay ? entryMap.get(selectedDay.dateStr) : null;

    return (
        <div className="heatmap-container" style={{ '--habit-accent': accentColor }}>
            <div className="heatmap-top-bar">
                <div className="heatmap-status-readout tabular-nums" aria-live="polite">
                    {inspectedDay
                        ? formatCellStatus(inspectedDay)
                        : isGlobal
                          ? `${year} activity across all habits · hover or focus a day`
                          : `${year} streak grid · click any day to log, backfill, or edit notes`}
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

            <div className="heatmap-scroll" ref={scrollContainerRef}>
                <div className="heatmap-board">
                    <div className="heatmap-day-labels" aria-hidden="true">
                        <span className="heatmap-month-spacer" />
                        {dayLabels.map((lbl, idx) => (
                            <span key={lbl} className="heatmap-day-label">
                                {idx % 2 === 1 ? lbl : ''}
                            </span>
                        ))}
                    </div>

                    <div className="heatmap-weeks" role="grid" aria-label={`${year} habit contribution grid`}>
                        {weeks.map((week, wIdx) => (
                            <div key={wIdx} className="heatmap-week-col" role="row">
                                <span className="heatmap-month-label" aria-hidden="true">
                                    {week.monthLabel}
                                </span>
                                {week.days.map((day) => {
                                    const entry = !isGlobal ? entryMap.get(day.dateStr) : null;
                                    const level = isGlobal
                                        ? getGlobalHeatmapLevel(dailyTotals?.[day.dateStr] || 0, maxGlobalDaily)
                                        : getHabitHeatmapLevel(entry, isNumeric, targetValue);
                                    const interactive = day.inYear && !day.isFuture;
                                    const label = formatCellStatus(day);

                                    let cellClass = `heatmap-cell heatmap-level-${level}`;
                                    if (!day.inYear) cellClass += ' heatmap-cell-outside';
                                    else if (day.isFuture) cellClass += ' heatmap-cell-future';
                                    else if (!isGlobal && !entry && !day.isScheduled) {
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

            {/* Interactive Day Inspector / Backfill / Note Editor Modal */}
            {!isGlobal && selectedDay && (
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
                                <form onSubmit={handleBackfillOrUpdate} className="modal-form">
                                    <div
                                        className={`day-status-pill ${
                                            selectedEntry.isFreeze ? 'day-status-pill-freeze' : ''
                                        }`}
                                    >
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

                                    {isNumeric && !selectedEntry.isFreeze && (
                                        <div className="form-group">
                                            <label htmlFor="modal-day-value">
                                                Logged amount ({unit || 'times'})
                                            </label>
                                            <input
                                                id="modal-day-value"
                                                type="number"
                                                min="0"
                                                max="100000"
                                                value={valueInput}
                                                onChange={(e) =>
                                                    setValueInput(Math.max(0, parseInt(e.target.value, 10) || 0))
                                                }
                                            />
                                        </div>
                                    )}

                                    <div className="form-group">
                                        <label htmlFor="modal-note-edit">
                                            Reflection note (optional)
                                        </label>
                                        <textarea
                                            id="modal-note-edit"
                                            value={noteInput}
                                            onChange={(e) => setNoteInput(e.target.value)}
                                            placeholder="Add or edit a note for this day..."
                                            rows={3}
                                            maxLength={500}
                                        />
                                    </div>

                                    <div className="modal-footer modal-footer-split">
                                        {!selectedEntry.isFreeze && (
                                            <Button
                                                type="button"
                                                variant="danger"
                                                size="sm"
                                                onClick={handleRemoveEntry}
                                                disabled={busy}
                                            >
                                                <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                                                <span>Remove check-in</span>
                                            </Button>
                                        )}
                                        <div className="modal-footer-right">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => setSelectedDay(null)}
                                            >
                                                Cancel
                                            </Button>
                                            <Button type="submit" variant="primary" size="sm" disabled={busy}>
                                                <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                                                <span>{busy ? 'Saving…' : 'Save changes'}</span>
                                            </Button>
                                        </div>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={handleBackfillOrUpdate} className="modal-form">
                                    <div className="day-backfill-intro">
                                        <Calendar size={16} strokeWidth={1.5} aria-hidden="true" />
                                        <span>
                                            {selectedDay.isToday
                                                ? 'Log today with an optional reflection note.'
                                                : 'Forgot to log this day? Backfill it below.'}
                                        </span>
                                    </div>

                                    {isNumeric && (
                                        <div className="form-group">
                                            <label htmlFor="modal-backfill-value">
                                                Amount ({unit || 'times'}) — target: {targetValue}
                                            </label>
                                            <input
                                                id="modal-backfill-value"
                                                type="number"
                                                min="1"
                                                max="100000"
                                                value={valueInput}
                                                onChange={(e) =>
                                                    setValueInput(Math.max(1, parseInt(e.target.value, 10) || 1))
                                                }
                                                required
                                            />
                                        </div>
                                    )}

                                    <div className="form-group">
                                        <label htmlFor="modal-note-input">Note (optional)</label>
                                        <textarea
                                            id="modal-note-input"
                                            value={noteInput}
                                            onChange={(e) => setNoteInput(e.target.value)}
                                            placeholder="20-minute session, steady pace..."
                                            rows={3}
                                            maxLength={500}
                                            autoFocus
                                        />
                                    </div>

                                    <div className="modal-footer">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => setSelectedDay(null)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" variant="primary" size="sm" disabled={busy}>
                                            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                            <span>
                                                {busy
                                                    ? 'Logging…'
                                                    : selectedDay.isToday
                                                      ? 'Complete today'
                                                      : 'Backfill day'}
                                            </span>
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ContributionGrid;
