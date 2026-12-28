import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    Archive,
    ArrowLeft,
    Check,
    Flame,
    Hash,
    Minus,
    Pencil,
    Plus,
    RotateCcw,
    Snowflake,
    Trash2,
    Trophy,
    X,
} from 'lucide-react';
import api from '../api/axios.js';
import ContributionGrid from '../components/ContributionGrid.jsx';
import AnalyticsChart from '../components/AnalyticsChart.jsx';
import AppShell from '../components/AppShell.jsx';
import Button from '../components/ui/Button.jsx';
import Chip from '../components/ui/Chip.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import IconButton from '../components/ui/IconButton.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import Stat from '../components/ui/Stat.jsx';
import useTheme from '../hooks/useTheme.js';
import useToast from '../hooks/useToast.js';
import { formatEntryNote, formatStrengthLevel } from '../utils/habitDisplay.js';
import { formatReadableDate, getLocalTodayStr } from '../utils/dateUtils.js';
import {
    HABIT_COLOR_PRESETS,
    resolveHabitColor,
    TIME_OF_DAY_LABELS,
    TIME_OF_DAY_OPTIONS,
} from '../utils/habitColors.js';

const UNIT_PRESETS = ['glasses', 'pages', 'mins', 'steps', 'km', 'times'];

const HabitDetail = ({ setToken }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const toast = useToast();
    const [theme, setTheme] = useTheme();
    const userEmail = localStorage.getItem('userEmail') || 'User';

    const [habit, setHabit] = useState(null);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [notFound, setNotFound] = useState(false);
    const [busy, setBusy] = useState(false);
    const [freezing, setFreezing] = useState(false);

    // Edit habit modal states
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [editCat, setEditCat] = useState('General');
    const [editColor, setEditColor] = useState(HABIT_COLOR_PRESETS[0].hex);
    const [editFreq, setEditFreq] = useState('daily');
    const [editTimeOfDay, setEditTimeOfDay] = useState('anytime');
    const [editTargetType, setEditTargetType] = useState('boolean');
    const [editTargetValue, setEditTargetValue] = useState(1);
    const [editUnit, setEditUnit] = useState('glasses');
    const [saving, setSaving] = useState(false);

    // Inline note edit modal (triggered from timeline)
    const [editingNoteEntry, setEditingNoteEntry] = useState(null);
    const [noteDraft, setNoteDraft] = useState('');

    // Delete confirmation modal
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const syncEditForm = (data) => {
        setEditName(data.name);
        setEditDesc(data.description || '');
        setEditCat(data.category || 'General');
        setEditColor(resolveHabitColor(data.color));
        setEditFreq(data.frequency || 'daily');
        setEditTimeOfDay(data.timeOfDay || 'anytime');
        setEditTargetType(data.targetType || 'boolean');
        setEditTargetValue(data.targetValue || 1);
        setEditUnit(data.unit || 'glasses');
    };

    const loadHabit = useCallback(async () => {
        setLoading(true);
        setFetchError('');
        setNotFound(false);
        try {
            const res = await api.get(`/api/habits/${id}`);
            setHabit(res.data);
            syncEditForm(res.data);
        } catch (err) {
            console.error('Error fetching habit:', err);
            if (err.response?.status === 404 || err.response?.status === 400) {
                setNotFound(true);
                setFetchError(err.response?.data?.message || 'Habit not found.');
            } else {
                setFetchError('Could not load habit details. Check your connection and try again.');
            }
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        let isMounted = true;

        api.get(`/api/habits/${id}`)
            .then((res) => {
                if (!isMounted) return;
                setHabit(res.data);
                syncEditForm(res.data);
                setFetchError('');
                setNotFound(false);
            })
            .catch((err) => {
                if (!isMounted) return;
                console.error('Error fetching habit:', err);
                if (err.response?.status === 404 || err.response?.status === 400) {
                    setNotFound(true);
                    setFetchError(err.response?.data?.message || 'Habit not found.');
                    toast.error('Habit not found');
                } else {
                    setFetchError('Could not load habit details. Check your connection and try again.');
                    toast.error('Failed to load habit');
                }
            })
            .finally(() => {
                if (isMounted) setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [id, toast]);

    useEffect(() => {
        if (!isEditOpen && !isDeleteOpen && !editingNoteEntry) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsEditOpen(false);
                setIsDeleteOpen(false);
                setEditingNoteEntry(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isEditOpen, isDeleteOpen, editingNoteEntry]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('userEmail');
        if (setToken) setToken(null);
        toast.info('Signed out');
    };

    const handleToggleDate = async (dateStr = getLocalTodayStr(), note = '') => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await api.patch(`/api/habits/${id}/toggle`, { dateStr, note });
            setHabit((prev) => ({ ...prev, ...res.data }));
            const isToday = dateStr === getLocalTodayStr();
            if (isToday) {
                if (res.data.isCompletedToday) {
                    toast.success(`Completed for today — streak: ${res.data.streak}d`);
                } else {
                    toast.info('Marked incomplete');
                }
            } else {
                toast.success(`Updated check-in for ${dateStr}`);
            }
        } catch (err) {
            console.error('Toggle error:', err);
            toast.error(err.response?.data?.message || 'Failed to update status');
        } finally {
            setBusy(false);
        }
    };

    const handleProgressDelta = async (delta) => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await api.patch(`/api/habits/${id}/progress`, {
                delta,
                dateStr: getLocalTodayStr(),
            });
            const wasDone = habit?.isCompletedToday;
            setHabit((prev) => ({ ...prev, ...res.data }));
            if (res.data.isCompletedToday && !wasDone) {
                toast.success(`Target reached — streak: ${res.data.streak}d`);
            }
        } catch (err) {
            console.error('Progress error:', err);
            toast.error(err.response?.data?.message || 'Failed to update progress');
        } finally {
            setBusy(false);
        }
    };

    const handleSetProgressForDate = async (dateStr, value, note) => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await api.patch(`/api/habits/${id}/progress`, {
                dateStr,
                value,
                note,
            });
            setHabit((prev) => ({ ...prev, ...res.data }));
            toast.success(value > 0 ? `Saved log for ${dateStr}` : `Removed entry for ${dateStr}`);
        } catch (err) {
            console.error('Set progress error:', err);
            toast.error(err.response?.data?.message || 'Failed to save progress');
        } finally {
            setBusy(false);
        }
    };

    const handleSaveNote = async (dateStr, note) => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await api.patch(`/api/habits/${id}/entries/${dateStr}/note`, { note });
            setHabit((prev) => ({ ...prev, ...res.data }));
            toast.success(note.trim() ? 'Note saved' : 'Note cleared');
        } catch (err) {
            console.error('Save note error:', err);
            toast.error(err.response?.data?.message || 'Failed to save note');
        } finally {
            setBusy(false);
        }
    };

    const handleApplyFreeze = async () => {
        if (freezing) return;
        setFreezing(true);
        try {
            const res = await api.post(`/api/habits/${id}/freeze`);
            setHabit((prev) => ({ ...prev, ...res.data }));
            toast.success('Streak freeze applied');
        } catch (err) {
            console.error('Freeze error:', err);
            toast.error(err.response?.data?.message || 'Failed to apply streak freeze');
        } finally {
            setFreezing(false);
        }
    };

    const handleToggleArchive = async () => {
        try {
            const res = await api.patch(`/api/habits/${id}/archive`);
            setHabit((prev) => ({ ...prev, isArchived: res.data.isArchived }));
            toast.success(
                res.data.isArchived ? 'Habit archived' : 'Habit restored to active dashboard'
            );
        } catch (err) {
            console.error('Archive error:', err);
            toast.error('Failed to update archive status');
        }
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editName.trim()) {
            toast.error('Name cannot be empty');
            return;
        }

        setSaving(true);
        try {
            const res = await api.put(`/api/habits/${id}`, {
                name: editName.trim(),
                description: editDesc.trim(),
                category: editCat,
                color: editColor,
                frequency: editFreq,
                timeOfDay: editTimeOfDay,
                targetType: editTargetType,
                targetValue:
                    editTargetType === 'numeric' ? Math.max(1, Number(editTargetValue) || 1) : 1,
                unit: editTargetType === 'numeric' ? editUnit : '',
            });

            setHabit((prev) => ({ ...prev, ...res.data }));
            toast.success('Habit updated');
            setIsEditOpen(false);
        } catch (err) {
            console.error('Update error:', err);
            toast.error(err.response?.data?.message || 'Failed to save changes');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteHabit = async () => {
        setDeleting(true);
        try {
            await api.delete(`/api/habits/${id}`);
            toast.success('Habit deleted');
            navigate('/');
        } catch (err) {
            console.error('Delete error:', err);
            toast.error('Failed to delete habit');
            setDeleting(false);
        }
    };

    const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

    if (loading) {
        return (
            <AppShell
                userEmail={userEmail}
                theme={theme}
                onToggleTheme={toggleTheme}
                onLogout={handleLogout}
            >
                <div className="detail-skeleton" aria-label="Loading habit details">
                    <div className="detail-nav">
                        <Skeleton variant="strip" />
                        <Skeleton variant="strip" />
                    </div>
                    <Skeleton variant="title" />
                    <Skeleton variant="card" className="detail-skeleton-heatmap" />
                    <Skeleton variant="card" />
                </div>
            </AppShell>
        );
    }

    if (fetchError || !habit) {
        return (
            <AppShell
                userEmail={userEmail}
                theme={theme}
                onToggleTheme={toggleTheme}
                onLogout={handleLogout}
            >
                <EmptyState
                    icon={<AlertCircle size={20} strokeWidth={1.5} />}
                    title={notFound ? 'Habit not found' : 'Could not load habit'}
                    description={fetchError || 'This habit does not exist or could not be loaded.'}
                    action={
                        <div className="detail-error-actions">
                            {!notFound && (
                                <Button variant="secondary" size="sm" onClick={loadHabit}>
                                    Retry
                                </Button>
                            )}
                            <Button variant="primary" size="sm" onClick={() => navigate('/')}>
                                Back to habits
                            </Button>
                        </div>
                    }
                />
            </AppShell>
        );
    }

    const isNumeric = habit.targetType === 'numeric';
    const category = habit.category || 'General';
    const habitColor = resolveHabitColor(habit.color);
    const strengthLabel = formatStrengthLevel(habit.strengthLevel) || 'Forming';
    const timeLabel =
        habit.timeOfDay && habit.timeOfDay !== 'anytime'
            ? TIME_OF_DAY_LABELS[habit.timeOfDay]
            : null;
    const todayVal = habit.todayValue || 0;
    const targetVal = habit.targetValue || 1;

    const sortedEntries = [...(habit.entries || [])]
        .sort((a, b) => (b.dateStr || '').localeCompare(a.dateStr || ''))
        .slice(0, 12);

    return (
        <AppShell
            userEmail={userEmail}
            theme={theme}
            onToggleTheme={toggleTheme}
            onLogout={handleLogout}
        >
            <div className="detail-page" style={{ '--habit-accent': habitColor }}>
                {/* Action Toolbar */}
                <div className="detail-nav">
                    <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
                        <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                        <span>Habits</span>
                    </Button>

                    <div className="detail-top-actions">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleToggleArchive}
                            title={habit.isArchived ? 'Restore to active habits' : 'Archive habit'}
                        >
                            {habit.isArchived ? (
                                <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
                            ) : (
                                <Archive size={16} strokeWidth={1.5} aria-hidden="true" />
                            )}
                            <span>{habit.isArchived ? 'Restore' : 'Archive'}</span>
                        </Button>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setIsEditOpen(true)}
                            title="Edit habit"
                        >
                            <Pencil size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>Edit</span>
                        </Button>
                        <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setIsDeleteOpen(true)}
                            title="Delete habit"
                        >
                            <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>Delete</span>
                        </Button>
                    </div>
                </div>

                {/* Archived Notice */}
                {habit.isArchived && (
                    <div className="detail-banner detail-banner-warning" role="status">
                        <div className="detail-banner-left">
                            <Archive size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>This habit is archived and hidden from the active dashboard.</span>
                        </div>
                        <Button variant="secondary" size="sm" onClick={handleToggleArchive}>
                            Restore
                        </Button>
                    </div>
                )}

                {/* Streak Freeze Banner */}
                {habit.canFreezeYesterday && habit.streakFreezesAvailable > 0 && !habit.isArchived && (
                    <div className="detail-banner detail-banner-freeze" role="status">
                        <div className="detail-banner-left">
                            <Snowflake size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>
                                Missed the previous scheduled day? Use 1 of{' '}
                                <span className="tabular-nums">{habit.streakFreezesAvailable}</span>{' '}
                                remaining freezes to protect your streak.
                            </span>
                        </div>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleApplyFreeze}
                            disabled={freezing}
                        >
                            <Snowflake size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>{freezing ? 'Applying…' : 'Freeze yesterday'}</span>
                        </Button>
                    </div>
                )}

                {/* Title Header */}
                <header className="detail-title-header">
                    <div className="detail-title-left">
                        <div className="detail-meta-row">
                            <span className="detail-meta-cat">
                                <span
                                    className="detail-color-dot"
                                    style={{ backgroundColor: habitColor }}
                                    aria-hidden="true"
                                />
                                <span>{category}</span>
                            </span>
                            {timeLabel && (
                                <>
                                    <span className="meta-sep" aria-hidden="true">·</span>
                                    <span>{timeLabel}</span>
                                </>
                            )}
                            {habit.frequency && (
                                <>
                                    <span className="meta-sep" aria-hidden="true">·</span>
                                    <span className="meta-cap">{habit.frequency}</span>
                                </>
                            )}
                            {isNumeric && (
                                <>
                                    <span className="meta-sep" aria-hidden="true">·</span>
                                    <span className="tabular-nums">
                                        Target: {targetVal} {habit.unit} ({todayVal} today)
                                    </span>
                                </>
                            )}
                            <span className="meta-sep" aria-hidden="true">·</span>
                            <span>{strengthLabel}</span>
                        </div>

                        <h1 className="detail-heading">{habit.name}</h1>
                        {habit.description && (
                            <p className="detail-subtitle">{habit.description}</p>
                        )}
                    </div>

                    {!habit.isArchived && (
                        isNumeric ? (
                            <div className="detail-numeric-controls">
                                <div className="habit-stepper" role="group" aria-label="Today's progress">
                                    <IconButton
                                        size="md"
                                        onClick={() => handleProgressDelta(-1)}
                                        disabled={busy || todayVal <= 0}
                                        aria-label="Decrease today's count"
                                    >
                                        <Minus size={16} strokeWidth={1.5} aria-hidden="true" />
                                    </IconButton>
                                    <span className="detail-stepper-readout tabular-nums">
                                        <strong>{todayVal}</strong> / {targetVal} {habit.unit}
                                    </span>
                                    <IconButton
                                        size="md"
                                        className={habit.isCompletedToday ? 'habit-step-done' : ''}
                                        onClick={() => handleProgressDelta(1)}
                                        disabled={busy}
                                        aria-label="Increase today's count"
                                    >
                                        <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                                    </IconButton>
                                </div>
                                {!habit.isCompletedToday && (
                                    <Button
                                        variant="primary"
                                        size="md"
                                        onClick={() =>
                                            handleSetProgressForDate(getLocalTodayStr(), targetVal, '')
                                        }
                                        disabled={busy}
                                    >
                                        <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                        <span>Complete target</span>
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <Button
                                variant={habit.isCompletedToday ? 'secondary' : 'primary'}
                                size="md"
                                onClick={() => handleToggleDate(getLocalTodayStr(), '')}
                                disabled={busy}
                                className="detail-toggle-btn"
                            >
                                <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                <span>
                                    {habit.isCompletedToday ? 'Completed today' : 'Mark done today'}
                                </span>
                            </Button>
                        )
                    )}
                </header>

                {/* Hero: Full-Width 52-Week GitHub Streak Contribution Grid */}
                <section className="detail-card detail-heatmap-hero" aria-label="GitHub-style consistency streak grid">
                    <ContributionGrid
                        entries={habit.entries || []}
                        color={habitColor}
                        onToggleDate={handleToggleDate}
                        onUpdateProgress={handleSetProgressForDate}
                        onSaveNote={handleSaveNote}
                        frequency={habit.frequency || 'daily'}
                        targetType={habit.targetType || 'boolean'}
                        targetValue={targetVal}
                        unit={habit.unit || ''}
                        busy={busy}
                    />
                </section>

                {/* Stats Strip Below Heatmap */}
                <section className="detail-stats-strip" aria-label="Habit statistics">
                    <Stat
                        label="Current streak"
                        value={`${habit.streak || 0}d`}
                        icon={<Flame size={16} strokeWidth={1.5} />}
                        accent={(habit.streak || 0) > 0}
                    />
                    <div className="dash-stats-divider" aria-hidden="true" />
                    <Stat
                        label="Best streak"
                        value={`${habit.bestStreak || 0}d`}
                        icon={<Trophy size={16} strokeWidth={1.5} />}
                    />
                    <div className="dash-stats-divider" aria-hidden="true" />
                    <Stat
                        label="Strength"
                        value={`${habit.habitStrength || 0}%`}
                        subtext={strengthLabel}
                    />
                    <div className="dash-stats-divider" aria-hidden="true" />
                    <Stat
                        label="30-day rate"
                        value={`${habit.completionRate30 || 0}%`}
                        subtext={`${habit.totalCompletions || 0} total`}
                    />
                </section>

                {/* Notes Timeline & Weekday Chart */}
                <div className="detail-lower-grid">
                    <section className="detail-card" aria-label="Notes timeline">
                        <div className="detail-card-header">
                            <h2 className="detail-section-title">Notes timeline</h2>
                            <span className="detail-section-meta tabular-nums">
                                Latest {sortedEntries.length}
                            </span>
                        </div>

                        {sortedEntries.length === 0 ? (
                            <p className="detail-empty-timeline">
                                No check-ins logged yet. Mark today done or click any day on the
                                streak grid above to log and attach a note.
                            </p>
                        ) : (
                            <ul className="detail-timeline-list">
                                {sortedEntries.map((entry, idx) => {
                                    const cleanNote = formatEntryNote(entry.note);
                                    const dateKey = entry.dateStr || '';
                                    const isPartial =
                                        isNumeric &&
                                        !entry.isFreeze &&
                                        (entry.value || 0) < targetVal;
                                    return (
                                        <li
                                            key={entry._id || dateKey || idx}
                                            className="detail-timeline-item"
                                        >
                                            <span
                                                className={`detail-timeline-dot ${
                                                    entry.isFreeze
                                                        ? 'detail-timeline-dot-freeze'
                                                        : isPartial
                                                          ? 'detail-timeline-dot-partial'
                                                          : ''
                                                }`}
                                                aria-hidden="true"
                                            />
                                            <div className="detail-timeline-body">
                                                <div className="detail-timeline-date-row">
                                                    <span className="detail-timeline-date tabular-nums">
                                                        {formatReadableDate(entry.dateStr || entry.date)}
                                                    </span>
                                                    {entry.isFreeze && (
                                                        <span className="detail-freeze-tag">
                                                            <Snowflake
                                                                size={12}
                                                                strokeWidth={1.5}
                                                                aria-hidden="true"
                                                            />
                                                            <span>Freeze</span>
                                                        </span>
                                                    )}
                                                    {isNumeric && !entry.isFreeze && (
                                                        <span className="detail-value-tag tabular-nums">
                                                            {entry.value || 0}/{targetVal}{' '}
                                                            {habit.unit}
                                                            {isPartial ? ' (partial)' : ''}
                                                        </span>
                                                    )}
                                                </div>
                                                {cleanNote ? (
                                                    <p className="detail-timeline-note">
                                                        {cleanNote}
                                                    </p>
                                                ) : (
                                                    <span className="detail-timeline-muted">
                                                        Check-in logged
                                                    </span>
                                                )}
                                            </div>
                                            {dateKey && (
                                                <IconButton
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label={`Edit note for ${dateKey}`}
                                                    title="Edit note"
                                                    onClick={() => {
                                                        setEditingNoteEntry(entry);
                                                        setNoteDraft(cleanNote);
                                                    }}
                                                >
                                                    <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                                                </IconButton>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    <section className="detail-card" aria-label="Day-of-week breakdown">
                        <AnalyticsChart dayOfWeekStats={habit.dayOfWeekStats || {}} />
                    </section>
                </div>

                {/* Inline Edit Note Modal */}
                {editingNoteEntry && (
                    <div className="modal-overlay" onClick={() => setEditingNoteEntry(null)}>
                        <div
                            className="modal-card"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="edit-note-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-header">
                                <h3 id="edit-note-title">
                                    Note for {formatReadableDate(editingNoteEntry.dateStr || editingNoteEntry.date)}
                                </h3>
                                <IconButton
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setEditingNoteEntry(null)}
                                    aria-label="Close note editor"
                                >
                                    <X size={16} strokeWidth={1.5} aria-hidden="true" />
                                </IconButton>
                            </div>
                            <form
                                className="modal-form"
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    await handleSaveNote(editingNoteEntry.dateStr, noteDraft);
                                    setEditingNoteEntry(null);
                                }}
                            >
                                <div className="form-group">
                                    <label htmlFor="timeline-note-textarea">Reflection note</label>
                                    <textarea
                                        id="timeline-note-textarea"
                                        value={noteDraft}
                                        onChange={(e) => setNoteDraft(e.target.value)}
                                        placeholder="Write a quick reflection or clear to remove..."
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
                                        onClick={() => setEditingNoteEntry(null)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit" variant="primary" size="sm" disabled={busy}>
                                        {busy ? 'Saving…' : 'Save note'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Edit Habit Modal */}
                {isEditOpen && (
                    <div className="modal-overlay" onClick={() => setIsEditOpen(false)}>
                        <div
                            className="modal-card modal-card-wide"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="edit-habit-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-header">
                                <h3 id="edit-habit-title">Edit habit</h3>
                                <IconButton
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setIsEditOpen(false)}
                                    aria-label="Close edit modal"
                                >
                                    <X size={16} strokeWidth={1.5} aria-hidden="true" />
                                </IconButton>
                            </div>

                            <form onSubmit={handleSaveEdit} className="modal-form">
                                <div className="form-group">
                                    <label htmlFor="edit-name">Name</label>
                                    <input
                                        id="edit-name"
                                        type="text"
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                        maxLength={120}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="edit-desc">Identity / Motivation</label>
                                    <input
                                        id="edit-desc"
                                        type="text"
                                        value={editDesc}
                                        onChange={(e) => setEditDesc(e.target.value)}
                                        maxLength={400}
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Goal type</label>
                                    <div className="tracking-type-toggle">
                                        <button
                                            type="button"
                                            className={`tracking-type-btn ${
                                                editTargetType === 'boolean' ? 'active' : ''
                                            }`}
                                            onClick={() => setEditTargetType('boolean')}
                                        >
                                            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Check-off</span>
                                        </button>
                                        <button
                                            type="button"
                                            className={`tracking-type-btn ${
                                                editTargetType === 'numeric' ? 'active' : ''
                                            }`}
                                            onClick={() => setEditTargetType('numeric')}
                                        >
                                            <Hash size={16} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Numeric target</span>
                                        </button>
                                    </div>
                                </div>

                                {editTargetType === 'numeric' && (
                                    <div className="form-row numeric-inputs-row">
                                        <div className="form-group">
                                            <label htmlFor="edit-target-val">Daily target</label>
                                            <input
                                                id="edit-target-val"
                                                type="number"
                                                min="1"
                                                max="100000"
                                                value={editTargetValue}
                                                onChange={(e) =>
                                                    setEditTargetValue(
                                                        Math.max(
                                                            1,
                                                            parseInt(e.target.value, 10) || 1
                                                        )
                                                    )
                                                }
                                                required
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="edit-unit">Unit</label>
                                            <input
                                                id="edit-unit"
                                                type="text"
                                                value={editUnit}
                                                onChange={(e) => setEditUnit(e.target.value)}
                                                maxLength={30}
                                                required
                                            />
                                        </div>
                                    </div>
                                )}

                                {editTargetType === 'numeric' && (
                                    <div className="unit-presets-row">
                                        <span className="unit-presets-label">Presets</span>
                                        {UNIT_PRESETS.map((u) => (
                                            <Chip
                                                key={u}
                                                selected={editUnit === u}
                                                onClick={() => setEditUnit(u)}
                                            >
                                                {u}
                                            </Chip>
                                        ))}
                                    </div>
                                )}

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="edit-cat">Category</label>
                                        <select
                                            id="edit-cat"
                                            value={editCat}
                                            onChange={(e) => setEditCat(e.target.value)}
                                        >
                                            <option value="Career">Career</option>
                                            <option value="Health">Health</option>
                                            <option value="Fitness">Fitness</option>
                                            <option value="Finance">Finance</option>
                                            <option value="Learning">Learning</option>
                                            <option value="General">General</option>
                                        </select>
                                    </div>

                                    <div className="form-group">
                                        <label htmlFor="edit-freq">Frequency</label>
                                        <select
                                            id="edit-freq"
                                            value={editFreq}
                                            onChange={(e) => setEditFreq(e.target.value)}
                                        >
                                            <option value="daily">Daily</option>
                                            <option value="weekdays">Weekdays (Mon–Fri)</option>
                                            <option value="weekends">Weekends only</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="edit-time">Routine time</label>
                                    <select
                                        id="edit-time"
                                        value={editTimeOfDay}
                                        onChange={(e) => setEditTimeOfDay(e.target.value)}
                                    >
                                        {TIME_OF_DAY_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label>Habit color</label>
                                    <div className="color-palette">
                                        {HABIT_COLOR_PRESETS.map((preset) => (
                                            <button
                                                type="button"
                                                key={preset.hex}
                                                className={`color-swatch ${
                                                    editColor.toLowerCase() ===
                                                    preset.hex.toLowerCase()
                                                        ? 'selected'
                                                        : ''
                                                }`}
                                                style={{ backgroundColor: preset.hex }}
                                                onClick={() => setEditColor(preset.hex)}
                                                title={preset.label}
                                                aria-label={`Select color ${preset.label}`}
                                                aria-pressed={
                                                    editColor.toLowerCase() ===
                                                    preset.hex.toLowerCase()
                                                }
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="modal-footer">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="md"
                                        onClick={() => setIsEditOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="primary"
                                        size="md"
                                        disabled={saving}
                                    >
                                        {saving ? 'Saving…' : 'Save changes'}
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* Delete Confirmation Modal */}
                {isDeleteOpen && (
                    <div className="modal-overlay" onClick={() => setIsDeleteOpen(false)}>
                        <div
                            className="modal-card delete-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="delete-habit-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-header">
                                <h3 id="delete-habit-title">Delete habit</h3>
                                <IconButton
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setIsDeleteOpen(false)}
                                    aria-label="Close delete modal"
                                >
                                    <X size={16} strokeWidth={1.5} aria-hidden="true" />
                                </IconButton>
                            </div>
                            <div className="modal-body">
                                <p className="detail-delete-msg">
                                    Delete <strong>{habit.name}</strong> permanently?
                                </p>
                                <p className="detail-delete-sub tabular-nums">
                                    All streak history, {habit.totalCompletions || 0} logged
                                    check-ins, and notes will be removed.
                                </p>
                            </div>
                            <div className="modal-footer">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="md"
                                    onClick={() => setIsDeleteOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    variant="danger"
                                    size="md"
                                    onClick={handleDeleteHabit}
                                    disabled={deleting}
                                >
                                    {deleting ? 'Deleting…' : 'Delete habit'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppShell>
    );
};

export default HabitDetail;
