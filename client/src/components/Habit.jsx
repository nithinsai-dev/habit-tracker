import { Link } from 'react-router-dom';
import { Check, Flame, Minus, Plus, RotateCcw, Snowflake } from 'lucide-react';
import Button from './ui/Button.jsx';
import IconButton from './ui/IconButton.jsx';
import Row from './ui/Row.jsx';
import { formatStrengthLevel } from '../utils/habitDisplay.js';
import { resolveHabitColor, TIME_OF_DAY_LABELS } from '../utils/habitColors.js';

function MiniStreakGrid({
    last7Days = [],
    habit,
    selectedDateStr,
    isArchived,
    isToggling,
    onToggleDate,
    onSelectDate,
}) {
    const isNumeric = habit.targetType === 'numeric';
    const targetVal = habit.targetValue || 1;

    return (
        <div className="habit-mini-strip" aria-label={`Last 7 days for ${habit.name}`}>
            {last7Days.map((day, idx) => {
                const isRestDay = day.isScheduled === false;
                const isPartial =
                    isNumeric && !day.completed && !day.isFreeze && (day.value || 0) > 0;
                const isSelected = day.dateStr === selectedDateStr;

                let statusText = 'Missed';
                if (day.completed) {
                    statusText = day.isFreeze ? 'Frozen' : 'Completed';
                } else if (isPartial) {
                    statusText = `${day.value}/${targetVal} ${habit.unit || ''}`.trim();
                } else if (isRestDay) {
                    statusText = 'Rest day';
                }

                const title = `${day.dateStr}: ${statusText}`;

                let cellClass = 'mini-strip-cell';
                if (day.completed) {
                    cellClass += day.isFreeze ? ' mini-strip-cell-freeze' : ' mini-strip-cell-filled';
                } else if (isPartial) {
                    cellClass += ' mini-strip-cell-partial';
                } else if (isRestDay) {
                    cellClass += ' mini-strip-cell-rest';
                }
                if (isSelected) {
                    cellClass += ' mini-strip-cell-selected';
                }

                if (isArchived) {
                    return <span key={day.dateStr || idx} title={title} className={cellClass} />;
                }

                return (
                    <button
                        key={day.dateStr || idx}
                        type="button"
                        title={
                            isNumeric
                                ? `${title} — click to log for this day`
                                : `${title} — click to toggle`
                        }
                        aria-label={`${habit.name} on ${day.dateStr}: ${statusText}`}
                        className={cellClass}
                        disabled={isToggling}
                        onClick={() => {
                            if (isNumeric) {
                                onSelectDate?.(day.dateStr);
                            } else {
                                onToggleDate?.(habit._id, day.dateStr);
                            }
                        }}
                    />
                );
            })}
        </div>
    );
}

function MiniProgressRing({ value, target }) {
    const size = 28;
    const strokeWidth = 2.5;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const ratio = Math.min(1, Math.max(0, (value || 0) / (target || 1)));
    const dashOffset = circumference * (1 - ratio);

    return (
        <svg
            className="habit-mini-ring"
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            aria-hidden="true"
        >
            <circle
                className="habit-mini-ring-track"
                cx={size / 2}
                cy={size / 2}
                r={radius}
                strokeWidth={strokeWidth}
            />
            <circle
                className="habit-mini-ring-fill"
                cx={size / 2}
                cy={size / 2}
                r={radius}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
            />
        </svg>
    );
}

function Habit({
    habit,
    selectedDateStr,
    isSelectedToday,
    onToggle,
    onProgress,
    onSelectDate,
    onRestore,
    isToggling,
}) {
    const category = habit.category || 'General';
    const strengthLabel = formatStrengthLevel(habit.strengthLevel);
    const habitColor = resolveHabitColor(habit.color);
    const isArchived = Boolean(habit.isArchived);

    const isNumeric = habit.targetType === 'numeric';
    const targetVal = habit.targetValue || 1;
    const unit = habit.unit || (isNumeric ? 'times' : '');

    // Derive status for the currently selected date in the week strip (defaults to Today)
    const selectedDayData = (habit.last7Days || []).find((d) => d.dateStr === selectedDateStr);
    const currentVal = isSelectedToday
        ? habit.todayValue || 0
        : selectedDayData?.value || 0;
    const isFrozen = selectedDayData?.isFreeze || false;
    const isDone = isSelectedToday
        ? habit.isCompletedToday || (isNumeric && currentVal >= targetVal)
        : Boolean(selectedDayData?.completed);

    const timeLabel =
        habit.timeOfDay && habit.timeOfDay !== 'anytime'
            ? TIME_OF_DAY_LABELS[habit.timeOfDay]
            : null;

    return (
        <Row
            className={`habit-row ${isDone ? 'habit-row-done' : ''}`}
            style={{ '--habit-accent': habitColor }}
        >
            <div className="habit-row-left">
                <span className="habit-color-bar" aria-hidden="true" />
                <div className="habit-row-info">
                    <Link to={`/habits/${habit._id}`} className="habit-row-link">
                        <span className="habit-row-title">{habit.name}</span>
                    </Link>
                    {habit.description && (
                        <p className="habit-row-desc">{habit.description}</p>
                    )}
                    <div className="habit-row-meta">
                        <span>{category}</span>
                        {timeLabel && (
                            <>
                                <span className="meta-sep" aria-hidden="true">·</span>
                                <span>{timeLabel}</span>
                            </>
                        )}
                        {habit.frequency && habit.frequency !== 'daily' && (
                            <>
                                <span className="meta-sep" aria-hidden="true">·</span>
                                <span className="meta-cap">{habit.frequency}</span>
                            </>
                        )}
                        {strengthLabel && (
                            <>
                                <span className="meta-sep" aria-hidden="true">·</span>
                                <span>
                                    {strengthLabel}
                                    {habit.habitStrength !== undefined ? ` (${habit.habitStrength}%)` : ''}
                                </span>
                            </>
                        )}
                        {isNumeric && (
                            <>
                                <span className="meta-sep" aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                    {currentVal}/{targetVal} {unit}
                                </span>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <div className="habit-row-right">
                <span
                    className="habit-row-streak tabular-nums"
                    title={
                        habit.bestStreak > 0
                            ? `Active streak: ${habit.streak || 0}d (Best: ${habit.bestStreak}d)`
                            : `Active streak: ${habit.streak || 0}d`
                    }
                >
                    <Flame size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>{habit.streak || 0}d</span>
                </span>

                <MiniStreakGrid
                    last7Days={habit.last7Days || []}
                    habit={habit}
                    selectedDateStr={selectedDateStr}
                    isArchived={isArchived}
                    isToggling={isToggling}
                    onToggleDate={onToggle}
                    onSelectDate={onSelectDate}
                />

                {isArchived ? (
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onRestore?.(habit._id)}
                        disabled={isToggling}
                    >
                        <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>Restore</span>
                    </Button>
                ) : !isNumeric ? (
                    <IconButton
                        size="sm"
                        className={
                            isFrozen
                                ? 'habit-check-btn habit-check-btn-frozen'
                                : isDone
                                  ? 'habit-check-btn habit-check-btn-done'
                                  : 'habit-check-btn'
                        }
                        onClick={() => onToggle(habit._id, selectedDateStr)}
                        disabled={isToggling}
                        title={
                            isDone
                                ? `Mark incomplete for ${isSelectedToday ? 'today' : selectedDateStr}`
                                : `Mark complete for ${isSelectedToday ? 'today' : selectedDateStr}`
                        }
                        aria-label={
                            isDone
                                ? `Mark ${habit.name} incomplete for ${selectedDateStr}`
                                : `Mark ${habit.name} complete for ${selectedDateStr}`
                        }
                        aria-pressed={isDone}
                    >
                        {isFrozen ? (
                            <Snowflake size={15} strokeWidth={1.5} aria-hidden="true" />
                        ) : isDone ? (
                            <Check size={16} strokeWidth={2} aria-hidden="true" />
                        ) : (
                            <span className="habit-check-empty" aria-hidden="true" />
                        )}
                    </IconButton>
                ) : (
                    <div className="habit-stepper" role="group" aria-label={`${habit.name} progress`}>
                        <MiniProgressRing value={currentVal} target={targetVal} />
                        <IconButton
                            size="sm"
                            onClick={() => onProgress(habit._id, -1, selectedDateStr)}
                            disabled={isToggling || currentVal <= 0}
                            title="Decrease count"
                            aria-label={`Decrease ${habit.name}`}
                        >
                            <Minus size={15} strokeWidth={1.5} aria-hidden="true" />
                        </IconButton>
                        <span className="habit-stepper-val tabular-nums">
                            {currentVal}/{targetVal}
                        </span>
                        <IconButton
                            size="sm"
                            className={isDone ? 'habit-step-done' : ''}
                            onClick={() => onProgress(habit._id, 1, selectedDateStr)}
                            disabled={isToggling}
                            title="Increase count"
                            aria-label={`Increase ${habit.name}`}
                        >
                            <Plus size={15} strokeWidth={1.5} aria-hidden="true" />
                        </IconButton>
                    </div>
                )}
            </div>
        </Row>
    );
}

export default Habit;
