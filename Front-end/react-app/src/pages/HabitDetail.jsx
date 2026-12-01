import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    AlertCircle,
    Archive,
    ArrowLeft,
    Check,
    Flame,
    Hash,
    Pencil,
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

const COLOR_PRESETS = ['#3ECF8E', '#8b7cff', '#22d3ee', '#fb923c', '#f472b6', '#f59e0b', '#ec4899'];
const UNIT_PRESETS = ['glasses', 'pages', 'mins', 'steps', 'km', 'times'];

const CATEGORY_CLASS_MAP = {
    Career: 'career',
    Health: 'health',
    Fitness: 'fitness',
    Finance: 'finance',
    Learning: 'learning',
    General: 'general',
};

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
    const [toggling, setToggling] = useState(false);
    const [freezing, setFreezing] = useState(false);

    // Edit modal states
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [editCat, setEditCat] = useState('General');
    const [editColor, setEditColor] = useState(COLOR_PRESETS[0]);
    const [editFreq, setEditFreq] = useState('daily');
    const [editTargetType, setEditTargetType] = useState('boolean');
    const [editTargetValue, setEditTargetValue] = useState(1);
    const [editUnit, setEditUnit] = useState('glasses');
    const [saving, setSaving] = useState(false);

    // Delete confirmation modal
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const syncEditForm = (data) => {
        setEditName(data.name);
        setEditDesc(data.description || '');
        setEditCat(data.category || 'General');
        setEditColor(data.color || COLOR_PRESETS[0]);
        setEditFreq(data.frequency || 'daily');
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
            if (err.response?.status === 404) {
                setNotFound(true);
                setFetchError('Habit not found.');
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
                if (err.response?.status === 404) {
                    setNotFound(true);
                    setFetchError('Habit not found.');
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
        if (!isEditOpen && !isDeleteOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsEditOpen(false);
                setIsDeleteOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isEditOpen, isDeleteOpen]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('userEmail');
        if (setToken) setToken(null);
        toast.info('Signed out');
    };

    const handleToggleToday = async (note = '') => {
        if (toggling) return;
        setToggling(true);

        try {
            const res = await api.patch(`/api/habits/${id}/toggle`, { note });
            setHabit((prev) => ({ ...prev, ...res.data }));
            if (res.data.isCompletedToday) {
                toast.success(`Completed for today — streak: ${res.data.streak}d`);
            } else {
                toast.info('Marked incomplete');
            }
        } catch (err) {
            console.error('Toggle error:', err);
            toast.error('Failed to update status');
        } finally {
            setToggling(false);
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
            toast.error('Failed to save changes');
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
    const categoryKey = CATEGORY_CLASS_MAP[category] || 'general';
    const strengthLabel = formatStrengthLevel(habit.strengthLevel) || 'Forming';

    const sortedEntries = [...(habit.entries || [])]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 10);

    return (
        <AppShell
            userEmail={userEmail}
            theme={theme}
            onToggleTheme={toggleTheme}
            onLogout={handleLogout}
        >
            <div className="detail-page">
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
                {habit.canFreezeYesterday && habit.streakFreezesAvailable > 0 && (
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
                                    className={`habit-cat-dot habit-cat-dot-${categoryKey}`}
                                    aria-hidden="true"
                                />
                                <span>{category}</span>
                            </span>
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
                                        Target: {habit.targetValue} {habit.unit}
                                        {habit.todayValue !== undefined &&
                                            ` (${habit.todayValue} today)`}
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

                    <Button
                        variant={habit.isCompletedToday ? 'secondary' : 'primary'}
                        size="md"
                        onClick={() => handleToggleToday('')}
                        disabled={toggling}
                        className="detail-toggle-btn"
                    >
                        <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                        <span>
                            {habit.isCompletedToday ? 'Completed today' : 'Mark done today'}
                        </span>
                    </Button>
                </header>

                {/* Hero: Full-Width Contribution Heatmap Directly Under Title */}
                <section className="detail-card detail-heatmap-hero" aria-label="Consistency heatmap">
                    <ContributionGrid
                        entries={habit.entries || []}
                        onComplete={handleToggleToday}
                        frequency={habit.frequency || 'daily'}
                        targetType={habit.targetType || 'boolean'}
                        targetValue={habit.targetValue || 1}
                        unit={habit.unit || ''}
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
                                No check-ins logged yet. Mark today done or select today on the
                                heatmap to attach a note.
                            </p>
                        ) : (
                            <ul className="detail-timeline-list">
                                {sortedEntries.map((entry, idx) => {
                                    const cleanNote = formatEntryNote(entry.note);
                                    return (
                                        <li
                                            key={entry._id || entry.dateStr || idx}
                                            className="detail-timeline-item"
                                        >
                                            <span
                                                className={`detail-timeline-dot ${
                                                    entry.isFreeze ? 'detail-timeline-dot-freeze' : ''
                                                }`}
                                                aria-hidden="true"
                                            />
                                            <div className="detail-timeline-body">
                                                <div className="detail-timeline-date-row">
                                                    <span className="detail-timeline-date tabular-nums">
                                                        {new Date(entry.date).toLocaleDateString(
                                                            undefined,
                                                            {
                                                                weekday: 'short',
                                                                year: 'numeric',
                                                                month: 'short',
                                                                day: 'numeric',
                                                            }
                                                        )}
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
                                                            {entry.value || 0}/{habit.targetValue}{' '}
                                                            {habit.unit}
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
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="edit-desc">Description</label>
                                    <input
                                        id="edit-desc"
                                        type="text"
                                        value={editDesc}
                                        onChange={(e) => setEditDesc(e.target.value)}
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
                                    <label>Color</label>
                                    <div className="color-palette">
                                        {COLOR_PRESETS.map((c, idx) => (
                                            <button
                                                type="button"
                                                key={c}
                                                className={`color-swatch color-swatch-${idx} ${
                                                    editColor === c ? 'selected' : ''
                                                }`}
                                                onClick={() => setEditColor(c)}
                                                aria-label={`Select color ${c}`}
                                                aria-pressed={editColor === c}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="modal-footer">
                                    <Button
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
                                    variant="secondary"
                                    size="md"
                                    onClick={() => setIsDeleteOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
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
