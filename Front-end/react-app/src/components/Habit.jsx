import { Link } from 'react-router-dom';
import { Check, Flame, Minus, Plus } from 'lucide-react';
import IconButton from './ui/IconButton.jsx';
import Row from './ui/Row.jsx';
import { formatStrengthLevel } from '../utils/habitDisplay.js';

const CATEGORY_CLASS_MAP = {
    Career: 'career',
    Health: 'health',
    Fitness: 'fitness',
    Finance: 'finance',
    Learning: 'learning',
    General: 'general',
};

function MiniStreakGrid({ last7Days = [] }) {
    return (
        <div className="habit-mini-strip" aria-label="Last 7 days">
            {last7Days.map((day, idx) => {
                const isRestDay = day.isScheduled === false;
                let statusText = 'Missed';
                if (day.completed) {
                    statusText = day.isFreeze ? 'Frozen' : 'Completed';
                } else if (isRestDay) {
                    statusText = 'Rest day';
                }

                const title = `${day.dateStr}: ${statusText}`;

                let cellClass = 'mini-strip-cell';
                if (day.completed) {
                    cellClass += day.isFreeze ? ' mini-strip-cell-freeze' : ' mini-strip-cell-filled';
                } else if (isRestDay) {
                    cellClass += ' mini-strip-cell-rest';
                }

                return <span key={day.dateStr || idx} title={title} className={cellClass} />;
            })}
        </div>
    );
}

function Habit({ habit, onToggle, onProgress, isToggling }) {
    const category = habit.category || 'General';
    const categoryKey = CATEGORY_CLASS_MAP[category] || 'general';
    const strengthLabel = formatStrengthLevel(habit.strengthLevel);

    const isNumeric = habit.targetType === 'numeric';
    const targetVal = habit.targetValue || 1;
    const currentVal = habit.todayValue || 0;
    const isDone = habit.isCompletedToday || (isNumeric && currentVal >= targetVal);
    const unit = habit.unit || (isNumeric ? 'times' : '');

    return (
        <Row className={isDone ? 'habit-row habit-row-done' : 'habit-row'}>
            <div className="habit-row-left">
                <span
                    className={`habit-cat-dot habit-cat-dot-${categoryKey}`}
                    aria-hidden="true"
                />
                <div className="habit-row-info">
                    <Link to={`/habits/${habit._id}`} className="habit-row-link">
                        <span className="habit-row-title">{habit.name}</span>
                    </Link>
                    <div className="habit-row-meta">
                        <span>{category}</span>
                        {habit.frequency && habit.frequency !== 'daily' && (
                            <>
                                <span className="meta-sep" aria-hidden="true">·</span>
                                <span className="meta-cap">{habit.frequency}</span>
                            </>
                        )}
                        {strengthLabel && (
                            <>
                                <span className="meta-sep" aria-hidden="true">·</span>
                                <span>{strengthLabel}</span>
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
                            ? `Current streak: ${habit.streak || 0}d (Best: ${habit.bestStreak}d)`
                            : `Current streak: ${habit.streak || 0}d`
                    }
                >
                    <Flame size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>{habit.streak || 0}d</span>
                </span>

                <MiniStreakGrid last7Days={habit.last7Days || []} />

                {!isNumeric ? (
                    <IconButton
                        size="sm"
                        className={isDone ? 'habit-check-btn habit-check-btn-done' : 'habit-check-btn'}
                        onClick={() => onToggle(habit._id)}
                        disabled={isToggling}
                        title={isDone ? 'Mark as incomplete' : 'Mark complete for today'}
                        aria-label={
                            isDone
                                ? `Mark ${habit.name} as incomplete`
                                : `Mark ${habit.name} as complete`
                        }
                        aria-pressed={isDone}
                    >
                        {isDone ? (
                            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                            <span className="habit-check-empty" aria-hidden="true" />
                        )}
                    </IconButton>
                ) : (
                    <div className="habit-stepper" role="group" aria-label={`${habit.name} progress`}>
                        <IconButton
                            size="sm"
                            onClick={() => onProgress(habit._id, -1)}
                            disabled={isToggling || currentVal <= 0}
                            title="Decrease count"
                            aria-label={`Decrease ${habit.name}`}
                        >
                            <Minus size={16} strokeWidth={1.5} aria-hidden="true" />
                        </IconButton>
                        <span className="habit-stepper-val tabular-nums">
                            {currentVal}/{targetVal}
                        </span>
                        <IconButton
                            size="sm"
                            className={isDone ? 'habit-step-done' : ''}
                            onClick={() => onProgress(habit._id, 1)}
                            disabled={isToggling}
                            title="Increase count"
                            aria-label={`Increase ${habit.name}`}
                        >
                            <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                        </IconButton>
                    </div>
                )}
            </div>
        </Row>
    );
}

export default Habit;
