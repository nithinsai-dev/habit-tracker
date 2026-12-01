import { useState, useEffect, useMemo, useCallback } from 'react';
import {
    AlertCircle,
    Archive,
    Check,
    Flame,
    Hash,
    Plus,
    Search,
    Snowflake,
    Sprout,
    X,
} from 'lucide-react';
import api from '../api/axios.js';
import Habit from '../components/Habit.jsx';
import AppShell from '../components/AppShell.jsx';
import BadgeModal from '../components/BadgeModal.jsx';
import Button from '../components/ui/Button.jsx';
import Chip from '../components/ui/Chip.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import IconButton from '../components/ui/IconButton.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import Stat from '../components/ui/Stat.jsx';
import useTheme from '../hooks/useTheme.js';
import useToast from '../hooks/useToast.js';

const CATEGORIES = ['All', 'Career', 'Health', 'Fitness', 'Finance', 'Learning', 'General'];
const COLOR_PRESETS = ['#3ECF8E', '#8b7cff', '#22d3ee', '#fb923c', '#f472b6', '#f59e0b', '#ec4899'];
const UNIT_PRESETS = ['glasses', 'pages', 'mins', 'steps', 'km', 'times'];

function HabitTracker({ setToken }) {
    const [habits, setHabits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [theme, setTheme] = useTheme();
    const toast = useToast();

    // Filters & Search & View mode
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [viewArchived, setViewArchived] = useState(false);

    // Gamification & Badges
    const [isBadgesOpen, setIsBadgesOpen] = useState(false);
    const [streakFreezes, setStreakFreezes] = useState(2);

    // Create Habit Modal state
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('General');
    const [color, setColor] = useState(COLOR_PRESETS[0]);
    const [frequency, setFrequency] = useState('daily');
    const [targetType, setTargetType] = useState('boolean');
    const [targetValue, setTargetValue] = useState(1);
    const [unit, setUnit] = useState('glasses');
    const [creating, setCreating] = useState(false);

    // Toggling in progress map to prevent double-click spam
    const [togglingMap, setTogglingMap] = useState({});

    const userEmail = localStorage.getItem('userEmail') || 'User';

    const fetchHabits = useCallback(async () => {
        setLoading(true);
        setFetchError('');
        try {
            const res = await api.get(`/api/habits?archived=${viewArchived}`);
            setHabits(res.data.habits || res.data || []);
            if (res.data.streakFreezesAvailable !== undefined) {
                setStreakFreezes(res.data.streakFreezesAvailable);
            }
        } catch (err) {
            console.error('Failed to fetch habits:', err);
            setFetchError('Could not load your habits. Check your connection and try again.');
            toast.error('Failed to load habits');
        } finally {
            setLoading(false);
        }
    }, [viewArchived, toast]);

    useEffect(() => {
        let active = true;

        api.get(`/api/habits?archived=${viewArchived}`)
            .then((res) => {
                if (!active) return;
                setHabits(res.data.habits || res.data || []);
                if (res.data.streakFreezesAvailable !== undefined) {
                    setStreakFreezes(res.data.streakFreezesAvailable);
                }
                setFetchError('');
            })
            .catch((err) => {
                if (!active) return;
                console.error('Failed to fetch habits:', err);
                setFetchError('Could not load your habits. Check your connection and try again.');
                toast.error('Failed to load habits');
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [viewArchived, toast]);

    useEffect(() => {
        if (!isAddModalOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setIsAddModalOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isAddModalOpen]);

    const handleViewChange = (nextArchived) => {
        if (nextArchived === viewArchived) return;
        setLoading(true);
        setFetchError('');
        setViewArchived(nextArchived);
    };

    const handleAddHabit = async (e) => {
        e.preventDefault();
        if (!name.trim()) {
            toast.error('Please enter a habit name');
            return;
        }

        setCreating(true);
        try {
            const res = await api.post('/api/habits', {
                name: name.trim(),
                description: description.trim(),
                category,
                color,
                frequency,
                targetType,
                targetValue: targetType === 'numeric' ? Math.max(1, Number(targetValue) || 1) : 1,
                unit: targetType === 'numeric' ? unit : '',
            });

            if (!viewArchived) {
                setHabits((prev) => [res.data, ...prev]);
            }
            toast.success('Habit created');
            setName('');
            setDescription('');
            setCategory('General');
            setColor(COLOR_PRESETS[0]);
            setFrequency('daily');
            setTargetType('boolean');
            setTargetValue(1);
            setUnit('glasses');
            setIsAddModalOpen(false);
        } catch (err) {
            console.error('Failed to add habit', err);
            toast.error(err.response?.data?.message || 'Failed to create habit');
        } finally {
            setCreating(false);
        }
    };

    const handleToggle = async (habitId) => {
        if (togglingMap[habitId]) return;

        const originalHabits = [...habits];
        const targetHabit = habits.find((h) => h._id === habitId);
        if (!targetHabit) return;

        const nextCompletedState = !targetHabit.isCompletedToday;

        // Optimistic UI update
        setHabits((prev) =>
            prev.map((h) => {
                if (h._id === habitId) {
                    const newStreak = nextCompletedState
                        ? (h.streak || 0) + 1
                        : Math.max(0, (h.streak || 1) - 1);
                    return {
                        ...h,
                        isCompletedToday: nextCompletedState,
                        completed: nextCompletedState,
                        todayValue: nextCompletedState ? h.targetValue || 1 : 0,
                        streak: newStreak,
                        bestStreak: Math.max(h.bestStreak || 0, newStreak),
                    };
                }
                return h;
            })
        );

        setTogglingMap((prev) => ({ ...prev, [habitId]: true }));

        try {
            const res = await api.patch(`/api/habits/${habitId}/toggle`);
            setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
            if (res.data.isCompletedToday) {
                toast.success(`Completed "${res.data.name}" — streak: ${res.data.streak}d`);
            } else {
                toast.info(`Marked "${res.data.name}" incomplete`);
            }
        } catch {
            setHabits(originalHabits);
            toast.error('Failed to update habit status');
        } finally {
            setTogglingMap((prev) => ({ ...prev, [habitId]: false }));
        }
    };

    const handleProgress = async (habitId, delta) => {
        const originalHabits = [...habits];
        const targetHabit = habits.find((h) => h._id === habitId);
        if (!targetHabit) return;

        const currentVal = targetHabit.todayValue || 0;
        const targetVal = targetHabit.targetValue || 1;
        const nextVal = Math.max(0, currentVal + delta);
        const isComplete = nextVal >= targetVal;

        // Optimistic update
        setHabits((prev) =>
            prev.map((h) => {
                if (h._id === habitId) {
                    return {
                        ...h,
                        todayValue: nextVal,
                        isCompletedToday: isComplete,
                        completed: isComplete,
                    };
                }
                return h;
            })
        );

        try {
            const res = await api.patch(`/api/habits/${habitId}/progress`, { delta });
            setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
            if (res.data.isCompletedToday && !targetHabit.isCompletedToday) {
                toast.success(`Target reached for "${res.data.name}" — streak: ${res.data.streak}d`);
            }
        } catch {
            setHabits(originalHabits);
            toast.error('Failed to update progress');
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('userEmail');
        if (setToken) setToken(null);
        toast.info('Signed out');
    };

    const filteredHabits = useMemo(() => {
        return habits.filter((h) => {
            const matchesSearch =
                h.name.toLowerCase().includes(search.toLowerCase()) ||
                (h.description && h.description.toLowerCase().includes(search.toLowerCase()));
            const matchesCategory = selectedCategory === 'All' || h.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [habits, search, selectedCategory]);

    const metrics = useMemo(() => {
        const total = habits.length;
        const completedToday = habits.filter((h) => h.isCompletedToday).length;
        const longestStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);
        const percentDone = total > 0 ? Math.round((completedToday / total) * 100) : 0;

        return { total, completedToday, longestStreak, percentDone };
    }, [habits]);

    const hasActiveFilters = Boolean(search.trim()) || selectedCategory !== 'All';

    return (
        <AppShell
            userEmail={userEmail}
            theme={theme}
            onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            onLogout={handleLogout}
            onOpenBadges={() => setIsBadgesOpen(true)}
        >
            {/* Inline Overview Stats Strip */}
            <section className="dash-stats-strip" aria-label="Daily overview">
                <div className="dash-stats-items">
                    <Stat
                        label="Today"
                        value={`${metrics.completedToday}/${metrics.total}`}
                        subtext={`${metrics.percentDone}%`}
                        accent={metrics.total > 0 && metrics.percentDone === 100}
                    />
                    <div className="dash-stats-divider" aria-hidden="true" />
                    <Stat
                        label="Best streak"
                        value={`${metrics.longestStreak}d`}
                        icon={<Flame size={16} strokeWidth={1.5} />}
                    />
                    <div className="dash-stats-divider" aria-hidden="true" />
                    <Stat
                        label="Freezes"
                        value={streakFreezes}
                        icon={<Snowflake size={16} strokeWidth={1.5} />}
                    />
                </div>

                <Button
                    variant="primary"
                    size="md"
                    onClick={() => setIsAddModalOpen(true)}
                    className="dash-new-habit-btn"
                >
                    <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>New habit</span>
                </Button>
            </section>

            {/* Toolbar: View Switcher + Search + Category Text Tabs */}
            <section className="dash-controls" aria-label="Filter and search habits">
                <div className="dash-toolbar-row">
                    <div className="dash-tabs" role="tablist" aria-label="Habit status">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={!viewArchived}
                            className={`dash-tab ${!viewArchived ? 'dash-tab-active' : ''}`}
                            onClick={() => handleViewChange(false)}
                        >
                            Active
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={viewArchived}
                            className={`dash-tab ${viewArchived ? 'dash-tab-active' : ''}`}
                            onClick={() => handleViewChange(true)}
                        >
                            Archived
                        </button>
                    </div>

                    <div className="dash-search-box">
                        <Search
                            size={16}
                            strokeWidth={1.5}
                            className="dash-search-icon"
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search habits..."
                            aria-label="Search habits"
                            className="dash-search-input"
                        />
                        {search && (
                            <IconButton
                                size="sm"
                                variant="ghost"
                                className="dash-search-clear"
                                onClick={() => setSearch('')}
                                aria-label="Clear search"
                            >
                                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                            </IconButton>
                        )}
                    </div>
                </div>

                <div className="dash-category-tabs" role="tablist" aria-label="Filter by category">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            role="tab"
                            aria-selected={selectedCategory === cat}
                            className={`dash-tab dash-cat-tab ${
                                selectedCategory === cat ? 'dash-tab-active' : ''
                            }`}
                            onClick={() => setSelectedCategory(cat)}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </section>

            {/* Habits List */}
            <section className="dash-list-section" aria-label="Habits">
                {loading ? (
                    <div className="dash-rows-card" aria-label="Loading habits">
                        {[0, 1, 2, 3].map((idx) => (
                            <div key={idx} className="habit-row habit-row-skeleton">
                                <div className="habit-row-left">
                                    <Skeleton variant="dot" />
                                    <div className="habit-skeleton-lines">
                                        <Skeleton variant="title" />
                                        <Skeleton variant="subtitle" />
                                    </div>
                                </div>
                                <div className="habit-row-right">
                                    <Skeleton variant="strip" />
                                    <Skeleton variant="control" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : fetchError ? (
                    <EmptyState
                        icon={<AlertCircle size={20} strokeWidth={1.5} />}
                        title="Failed to load habits"
                        description={fetchError}
                        action={
                            <Button variant="secondary" size="sm" onClick={fetchHabits}>
                                Retry
                            </Button>
                        }
                    />
                ) : filteredHabits.length === 0 ? (
                    viewArchived ? (
                        <EmptyState
                            icon={<Archive size={20} strokeWidth={1.5} />}
                            title="No archived habits"
                            description="Habits you archive will appear here."
                        />
                    ) : hasActiveFilters ? (
                        <EmptyState
                            icon={<Search size={20} strokeWidth={1.5} />}
                            title="No matching habits"
                            description="Try clearing your search or switching categories."
                            action={
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                        setSearch('');
                                        setSelectedCategory('All');
                                    }}
                                >
                                    Clear filters
                                </Button>
                            }
                        />
                    ) : (
                        <EmptyState
                            icon={<Sprout size={20} strokeWidth={1.5} />}
                            title="No habits yet"
                            description="Create your first habit to start tracking daily streaks."
                            action={
                                <Button
                                    variant="primary"
                                    size="md"
                                    onClick={() => setIsAddModalOpen(true)}
                                >
                                    <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                                    <span>New habit</span>
                                </Button>
                            }
                        />
                    )
                ) : (
                    <div className="dash-rows-card">
                        {filteredHabits.map((habit) => (
                            <Habit
                                key={habit._id}
                                habit={habit}
                                onToggle={handleToggle}
                                onProgress={handleProgress}
                                isToggling={!!togglingMap[habit._id]}
                            />
                        ))}
                    </div>
                )}
            </section>

            {/* Create Habit Modal */}
            {isAddModalOpen && (
                <div className="modal-overlay" onClick={() => setIsAddModalOpen(false)}>
                    <div
                        className="modal-card modal-card-wide"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="create-habit-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="modal-header">
                            <h3 id="create-habit-title">New habit</h3>
                            <IconButton
                                size="sm"
                                variant="ghost"
                                onClick={() => setIsAddModalOpen(false)}
                                aria-label="Close modal"
                            >
                                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                            </IconButton>
                        </div>

                        <form onSubmit={handleAddHabit} className="modal-form">
                            <div className="form-group">
                                <label htmlFor="habit-name">Name</label>
                                <input
                                    id="habit-name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Drink 8 glasses of water"
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="habit-desc">Description (optional)</label>
                                <input
                                    id="habit-desc"
                                    type="text"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Stay hydrated during the workday"
                                />
                            </div>

                            <div className="form-group">
                                <label>Goal type</label>
                                <div className="tracking-type-toggle">
                                    <button
                                        type="button"
                                        className={`tracking-type-btn ${
                                            targetType === 'boolean' ? 'active' : ''
                                        }`}
                                        onClick={() => setTargetType('boolean')}
                                    >
                                        <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                                        <span>Check-off</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={`tracking-type-btn ${
                                            targetType === 'numeric' ? 'active' : ''
                                        }`}
                                        onClick={() => setTargetType('numeric')}
                                    >
                                        <Hash size={16} strokeWidth={1.5} aria-hidden="true" />
                                        <span>Numeric target</span>
                                    </button>
                                </div>
                            </div>

                            {targetType === 'numeric' && (
                                <div className="form-row numeric-inputs-row">
                                    <div className="form-group">
                                        <label htmlFor="habit-target-val">Daily target</label>
                                        <input
                                            id="habit-target-val"
                                            type="number"
                                            min="1"
                                            max="100000"
                                            value={targetValue}
                                            onChange={(e) =>
                                                setTargetValue(
                                                    Math.max(1, parseInt(e.target.value, 10) || 1)
                                                )
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="habit-unit">Unit</label>
                                        <input
                                            id="habit-unit"
                                            type="text"
                                            value={unit}
                                            onChange={(e) => setUnit(e.target.value)}
                                            placeholder="glasses"
                                            required
                                        />
                                    </div>
                                </div>
                            )}

                            {targetType === 'numeric' && (
                                <div className="unit-presets-row">
                                    <span className="unit-presets-label">Presets</span>
                                    {UNIT_PRESETS.map((u) => (
                                        <Chip
                                            key={u}
                                            selected={unit === u}
                                            onClick={() => setUnit(u)}
                                        >
                                            {u}
                                        </Chip>
                                    ))}
                                </div>
                            )}

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="habit-cat">Category</label>
                                    <select
                                        id="habit-cat"
                                        value={category}
                                        onChange={(e) => setCategory(e.target.value)}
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
                                    <label htmlFor="habit-freq">Frequency</label>
                                    <select
                                        id="habit-freq"
                                        value={frequency}
                                        onChange={(e) => setFrequency(e.target.value)}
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
                                                color === c ? 'selected' : ''
                                            }`}
                                            onClick={() => setColor(c)}
                                            aria-label={`Select color ${c}`}
                                            aria-pressed={color === c}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="modal-footer">
                                <Button
                                    variant="secondary"
                                    size="md"
                                    onClick={() => setIsAddModalOpen(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="md"
                                    disabled={creating}
                                >
                                    {creating ? 'Creating…' : 'Create habit'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <BadgeModal isOpen={isBadgesOpen} onClose={() => setIsBadgesOpen(false)} />
        </AppShell>
    );
}

export default HabitTracker;
