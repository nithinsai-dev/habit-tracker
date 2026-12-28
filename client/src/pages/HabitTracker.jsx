import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
    AlertCircle,
    Archive,
    Calendar,
    Check,
    Clock,
    Flame,
    Hash,
    LayoutList,
    Moon,
    Plus,
    Search,
    Snowflake,
    Sparkles,
    Sprout,
    Sun,
    Sunrise,
    Trophy,
    X,
} from 'lucide-react';
import api from '../api/axios.js';
import Habit from '../components/Habit.jsx';
import InsightsView from '../components/InsightsView.jsx';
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
import {
    formatReadableDate,
    getLocalTodayStr,
    getRecentDays,
    isScheduledOnDate,
} from '../utils/dateUtils.js';
import {
    HABIT_COLOR_PRESETS,
    TIME_OF_DAY_OPTIONS,
} from '../utils/habitColors.js';

const CATEGORIES = ['All', 'Career', 'Health', 'Fitness', 'Finance', 'Learning', 'General'];
const UNIT_PRESETS = ['glasses', 'pages', 'mins', 'steps', 'km', 'times'];

const STARTER_TEMPLATES = [
    {
        name: 'Drink 8 glasses of water',
        description: 'Stay hydrated and energized throughout the day',
        category: 'Health',
        color: '#22D3EE',
        frequency: 'daily',
        timeOfDay: 'anytime',
        targetType: 'numeric',
        targetValue: 8,
        unit: 'glasses',
    },
    {
        name: 'Read 20 pages',
        description: 'Become a consistent daily reader',
        category: 'Learning',
        color: '#8B7CFF',
        frequency: 'daily',
        timeOfDay: 'evening',
        targetType: 'numeric',
        targetValue: 20,
        unit: 'pages',
    },
    {
        name: 'Morning walk',
        description: 'Start the morning with sunlight and movement',
        category: 'Fitness',
        color: '#3ECF8E',
        frequency: 'daily',
        timeOfDay: 'morning',
        targetType: 'boolean',
        targetValue: 1,
        unit: '',
    },
    {
        name: 'Deep work block',
        description: '60 minutes of focused work before distractions',
        category: 'Career',
        color: '#F59E0B',
        frequency: 'weekdays',
        timeOfDay: 'morning',
        targetType: 'boolean',
        targetValue: 1,
        unit: '',
    },
];

const ROUTINE_SECTIONS = [
    { key: 'morning', label: 'Morning', icon: Sunrise },
    { key: 'afternoon', label: 'Afternoon', icon: Sun },
    { key: 'evening', label: 'Evening', icon: Moon },
    { key: 'anytime', label: 'Anytime', icon: Clock },
];

function DailyProgressRing({ completed, total, percent }) {
    const size = 56;
    const strokeWidth = 4.5;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const ratio = total > 0 ? Math.min(1, completed / total) : 0;
    const dashOffset = circumference * (1 - ratio);

    return (
        <div className="dash-ring-wrap" aria-hidden="true">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="dash-ring-svg">
                <circle
                    className="dash-ring-track"
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    strokeWidth={strokeWidth}
                />
                <circle
                    className="dash-ring-fill"
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    strokeWidth={strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                />
            </svg>
            <span className="dash-ring-pct tabular-nums">{percent}%</span>
        </div>
    );
}

function triggerSubtleCelebration() {
    if (
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return;
    }
    confetti({
        particleCount: 42,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#3ECF8E', '#8B7CFF', '#22D3EE', '#F59E0B'],
        disableForReducedMotion: true,
    });
}

function HabitTracker({ setToken }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const activeView = searchParams.get('tab') === 'insights' ? 'insights' : 'today';

    const [habits, setHabits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [theme, setTheme] = useTheme();
    const toast = useToast();

    // Filters, Search, Date Strip & View mode
    const todayStr = getLocalTodayStr();
    const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [viewArchived, setViewArchived] = useState(false);
    const [groupByRoutine, setGroupByRoutine] = useState(true);

    // Gamification & Badges
    const [isBadgesOpen, setIsBadgesOpen] = useState(false);
    const [streakFreezes, setStreakFreezes] = useState(2);
    const [freezingHabitId, setFreezingHabitId] = useState(null);

    // Create Habit Modal state
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('General');
    const [color, setColor] = useState(HABIT_COLOR_PRESETS[0].hex);
    const [frequency, setFrequency] = useState('daily');
    const [timeOfDay, setTimeOfDay] = useState('anytime');
    const [targetType, setTargetType] = useState('boolean');
    const [targetValue, setTargetValue] = useState(1);
    const [unit, setUnit] = useState('glasses');
    const [creating, setCreating] = useState(false);
    const [creatingTemplate, setCreatingTemplate] = useState('');

    // Per-habit busy guard (prevents double-click spam & rapid numeric stepper race conditions)
    const [busyMap, setBusyMap] = useState({});
    const celebratedDateRef = useRef('');

    const userEmail = localStorage.getItem('userEmail') || 'User';
    const isSelectedToday = selectedDateStr === todayStr;
    const recentDays = useMemo(() => getRecentDays(todayStr, 7), [todayStr]);

    const handleSelectView = (nextView) => {
        if (nextView === 'insights') {
            setSearchParams({ tab: 'insights' });
        } else {
            setSearchParams({});
        }
    };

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

    const resetCreateForm = () => {
        setName('');
        setDescription('');
        setCategory('General');
        setColor(HABIT_COLOR_PRESETS[0].hex);
        setFrequency('daily');
        setTimeOfDay('anytime');
        setTargetType('boolean');
        setTargetValue(1);
        setUnit('glasses');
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
                timeOfDay,
                targetType,
                targetValue: targetType === 'numeric' ? Math.max(1, Number(targetValue) || 1) : 1,
                unit: targetType === 'numeric' ? unit : '',
            });

            if (!viewArchived) {
                setHabits((prev) => [res.data, ...prev]);
            }
            toast.success('Habit created');
            resetCreateForm();
            setIsAddModalOpen(false);
        } catch (err) {
            console.error('Failed to add habit', err);
            toast.error(err.response?.data?.message || 'Failed to create habit');
        } finally {
            setCreating(false);
        }
    };

    const handleAddFromTemplate = async (template) => {
        if (creatingTemplate) return;
        setCreatingTemplate(template.name);
        try {
            const res = await api.post('/api/habits', template);
            setHabits((prev) => [res.data, ...prev]);
            toast.success(`Added "${res.data.name}"`);
        } catch (err) {
            console.error('Template creation failed:', err);
            toast.error(err.response?.data?.message || 'Failed to add template');
        } finally {
            setCreatingTemplate('');
        }
    };

    const maybeCelebrateAllDone = useCallback(
        (updatedHabits, targetDateStr) => {
            if (targetDateStr !== todayStr || viewArchived) return;
            const scheduled = updatedHabits.filter((h) =>
                isScheduledOnDate(todayStr, h.frequency || 'daily')
            );
            if (scheduled.length === 0) return;
            const allDone = scheduled.every((h) => h.isCompletedToday);
            if (allDone && celebratedDateRef.current !== todayStr) {
                celebratedDateRef.current = todayStr;
                triggerSubtleCelebration();
                toast.success('All scheduled habits completed for today!');
            }
        },
        [todayStr, viewArchived, toast]
    );

    const performUndoToggle = useCallback(
        async (habitId, targetDate) => {
            setBusyMap((prev) => ({ ...prev, [habitId]: true }));
            try {
                const res = await api.patch(`/api/habits/${habitId}/toggle`, {
                    dateStr: targetDate,
                });
                setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
                toast.info(`Undid change for "${res.data.name}"`);
            } catch {
                toast.error('Failed to undo');
            } finally {
                setBusyMap((prev) => ({ ...prev, [habitId]: false }));
            }
        },
        [toast]
    );

    const handleToggle = useCallback(
        async (habitId, dateStr = selectedDateStr) => {
            if (busyMap[habitId]) return;

            const targetHabit = habits.find((h) => h._id === habitId);
            if (!targetHabit || targetHabit.isArchived) return;

            const targetDate = dateStr || todayStr;
            const isTargetToday = targetDate === todayStr;

            // Optimistic UI update for snappy feedback
            setHabits((prev) =>
                prev.map((h) => {
                    if (h._id !== habitId) return h;
                    const updatedLast7 = (h.last7Days || []).map((day) =>
                        day.dateStr === targetDate
                            ? {
                                  ...day,
                                  completed: !day.completed,
                                  isFreeze: false,
                                  value: !day.completed ? h.targetValue || 1 : 0,
                              }
                            : day
                    );
                    if (!isTargetToday) {
                        return { ...h, last7Days: updatedLast7 };
                    }
                    const nextCompleted = !h.isCompletedToday;
                    const nextStreak = nextCompleted
                        ? (h.streak || 0) + 1
                        : Math.max(0, (h.streak || 1) - 1);
                    return {
                        ...h,
                        isCompletedToday: nextCompleted,
                        completed: nextCompleted,
                        todayValue: nextCompleted ? h.targetValue || 1 : 0,
                        streak: nextStreak,
                        last7Days: updatedLast7,
                    };
                })
            );

            setBusyMap((prev) => ({ ...prev, [habitId]: true }));

            try {
                const res = await api.patch(`/api/habits/${habitId}/toggle`, {
                    dateStr: targetDate,
                });
                let nextList = [];
                setHabits((prev) => {
                    nextList = prev.map((h) => (h._id === habitId ? res.data : h));
                    return nextList;
                });

                const dayInfo = (res.data.last7Days || []).find((d) => d.dateStr === targetDate);
                const nowDone = isTargetToday
                    ? res.data.isCompletedToday
                    : Boolean(dayInfo?.completed);

                if (nowDone) {
                    const label = isTargetToday ? '' : ` (${targetDate})`;
                    toast.success(`Completed "${res.data.name}"${label} — streak: ${res.data.streak}d`, {
                        actionLabel: 'Undo',
                        onAction: () => performUndoToggle(habitId, targetDate),
                    });
                    maybeCelebrateAllDone(nextList, targetDate);
                } else {
                    toast.info(`Marked "${res.data.name}" incomplete`, {
                        actionLabel: 'Undo',
                        onAction: () => performUndoToggle(habitId, targetDate),
                    });
                }
            } catch {
                // Roll back reliably by restoring the target habit from the snapshot
                setHabits((prev) => prev.map((h) => (h._id === habitId ? targetHabit : h)));
                toast.error('Failed to update habit status');
            } finally {
                setBusyMap((prev) => ({ ...prev, [habitId]: false }));
            }
        },
        [busyMap, habits, selectedDateStr, todayStr, toast, performUndoToggle, maybeCelebrateAllDone]
    );

    const handleProgress = async (habitId, delta, dateStr = selectedDateStr) => {
        // Guard per-habit so rapid clicks cannot race and lose updates on the server
        if (busyMap[habitId]) return;

        const targetHabit = habits.find((h) => h._id === habitId);
        if (!targetHabit || targetHabit.isArchived) return;

        const targetDate = dateStr || todayStr;
        const isTargetToday = targetDate === todayStr;
        const targetVal = targetHabit.targetValue || 1;
        const dayBefore = (targetHabit.last7Days || []).find((d) => d.dateStr === targetDate);
        const currentVal = isTargetToday ? targetHabit.todayValue || 0 : dayBefore?.value || 0;
        const wasComplete = isTargetToday
            ? Boolean(targetHabit.isCompletedToday)
            : Boolean(dayBefore?.completed);
        const nextVal = Math.max(0, currentVal + delta);
        const isComplete = nextVal >= targetVal;

        setHabits((prev) =>
            prev.map((h) => {
                if (h._id !== habitId) return h;
                const updatedLast7 = (h.last7Days || []).map((day) =>
                    day.dateStr === targetDate
                        ? { ...day, value: nextVal, completed: isComplete, isFreeze: false }
                        : day
                );
                return {
                    ...h,
                    ...(isTargetToday
                        ? {
                              todayValue: nextVal,
                              isCompletedToday: isComplete,
                              completed: isComplete,
                          }
                        : {}),
                    last7Days: updatedLast7,
                };
            })
        );

        setBusyMap((prev) => ({ ...prev, [habitId]: true }));

        try {
            const res = await api.patch(`/api/habits/${habitId}/progress`, {
                delta,
                dateStr: targetDate,
            });
            let nextList = [];
            setHabits((prev) => {
                nextList = prev.map((h) => (h._id === habitId ? res.data : h));
                return nextList;
            });

            const dayAfter = (res.data.last7Days || []).find((d) => d.dateStr === targetDate);
            const nowComplete = isTargetToday
                ? res.data.isCompletedToday
                : Boolean(dayAfter?.completed);
            if (nowComplete && !wasComplete) {
                toast.success(`Target reached for "${res.data.name}" — streak: ${res.data.streak}d`);
                maybeCelebrateAllDone(nextList, targetDate);
            }
        } catch {
            setHabits((prev) => prev.map((h) => (h._id === habitId ? targetHabit : h)));
            toast.error('Failed to update progress');
        } finally {
            setBusyMap((prev) => ({ ...prev, [habitId]: false }));
        }
    };

    const handleQuickFreeze = async (habitId) => {
        if (freezingHabitId) return;
        setFreezingHabitId(habitId);
        try {
            const res = await api.post(`/api/habits/${habitId}/freeze`);
            setHabits((prev) => prev.map((h) => (h._id === habitId ? res.data : h)));
            if (res.data.streakFreezesAvailable !== undefined) {
                setStreakFreezes(res.data.streakFreezesAvailable);
            }
            toast.success(`Protected "${res.data.name}" with a streak freeze`);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Could not apply streak freeze');
        } finally {
            setFreezingHabitId(null);
        }
    };

    const handleRestoreHabit = async (habitId) => {
        if (busyMap[habitId]) return;
        setBusyMap((prev) => ({ ...prev, [habitId]: true }));
        try {
            await api.patch(`/api/habits/${habitId}/archive`);
            setHabits((prev) => prev.filter((h) => h._id !== habitId));
            toast.success('Habit restored to active dashboard');
        } catch {
            toast.error('Failed to restore habit');
        } finally {
            setBusyMap((prev) => ({ ...prev, [habitId]: false }));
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

    // Routine sections (only non-empty groups are shown)
    const groupedHabits = useMemo(() => {
        return ROUTINE_SECTIONS.map((sec) => ({
            ...sec,
            items: filteredHabits.filter((h) => (h.timeOfDay || 'anytime') === sec.key),
        })).filter((sec) => sec.items.length > 0);
    }, [filteredHabits]);

    // Stats computed accurately for the selected date + accurate distinction between active & all-time best streak
    const metrics = useMemo(() => {
        const scheduledHabits = habits.filter((h) =>
            isScheduledOnDate(selectedDateStr, h.frequency || 'daily')
        );
        const total = scheduledHabits.length || habits.length;
        const completedOnSelected = habits.filter((h) => {
            if (isSelectedToday) return h.isCompletedToday;
            const d = (h.last7Days || []).find((x) => x.dateStr === selectedDateStr);
            return Boolean(d?.completed);
        }).length;

        const longestCurrentStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);
        const allTimeBestStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak || 0), 0);
        const percentDone = total > 0 ? Math.min(100, Math.round((completedOnSelected / total) * 100)) : 0;

        return {
            total,
            completedOnSelected,
            longestCurrentStreak,
            allTimeBestStreak,
            percentDone,
        };
    }, [habits, selectedDateStr, isSelectedToday]);

    // Per-day completion counts for the top 7-day Week Strip
    const weekStripStats = useMemo(() => {
        return recentDays.map((day) => {
            const scheduled = habits.filter((h) =>
                isScheduledOnDate(day.dateStr, h.frequency || 'daily')
            ).length;
            const completed = habits.filter((h) => {
                const entry = (h.last7Days || []).find((d) => d.dateStr === day.dateStr);
                return Boolean(entry?.completed);
            }).length;
            return { ...day, scheduled, completed };
        });
    }, [recentDays, habits]);

    const atRiskHabits = useMemo(() => {
        if (viewArchived || streakFreezes <= 0) return [];
        return habits.filter((h) => h.canFreezeYesterday);
    }, [habits, viewArchived, streakFreezes]);

    const hasActiveFilters = Boolean(search.trim()) || selectedCategory !== 'All';

    return (
        <AppShell
            userEmail={userEmail}
            theme={theme}
            onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            onLogout={handleLogout}
            onOpenBadges={() => setIsBadgesOpen(true)}
            activeView={activeView}
            onSelectView={handleSelectView}
        >
            {activeView === 'insights' ? (
                <InsightsView />
            ) : (
                <>
                    {/* Hero Overview Strip with SVG Progress Ring */}
                    <section className="dash-stats-strip" aria-label="Daily overview">
                        <div className="dash-stats-items">
                            <div className="dash-today-summary">
                                <DailyProgressRing
                                    completed={metrics.completedOnSelected}
                                    total={metrics.total}
                                    percent={metrics.percentDone}
                                />
                                <Stat
                                    label={isSelectedToday ? 'Today' : formatReadableDate(selectedDateStr, { month: 'short', day: 'numeric' })}
                                    value={`${metrics.completedOnSelected}/${metrics.total}`}
                                    subtext={
                                        metrics.total > 0 && metrics.percentDone === 100
                                            ? 'All done'
                                            : `${metrics.percentDone}% done`
                                    }
                                    accent={metrics.total > 0 && metrics.percentDone === 100}
                                />
                            </div>
                            <div className="dash-stats-divider" aria-hidden="true" />
                            <Stat
                                label="Active streak"
                                value={`${metrics.longestCurrentStreak}d`}
                                subtext={
                                    metrics.allTimeBestStreak > 0
                                        ? `Best ${metrics.allTimeBestStreak}d`
                                        : undefined
                                }
                                icon={<Flame size={16} strokeWidth={1.5} />}
                            />
                            <div className="dash-stats-divider" aria-hidden="true" />
                            <Stat
                                label="Freezes"
                                value={`${streakFreezes}/2`}
                                subtext="this month"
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

                    {/* Actionable Streak Freeze Banner (when any habit missed yesterday) */}
                    {atRiskHabits.length > 0 && (
                        <section className="dash-freeze-banner" role="status" aria-label="Protect your streak">
                            <div className="dash-freeze-left">
                                <Snowflake size={16} strokeWidth={1.5} aria-hidden="true" />
                                <span>
                                    <strong>{atRiskHabits[0].name}</strong> missed the last scheduled day.
                                    Use 1 of <span className="tabular-nums">{streakFreezes}</span> monthly freezes to keep your streak alive?
                                </span>
                            </div>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleQuickFreeze(atRiskHabits[0]._id)}
                                disabled={freezingHabitId === atRiskHabits[0]._id}
                            >
                                <Snowflake size={14} strokeWidth={1.5} aria-hidden="true" />
                                <span>
                                    {freezingHabitId === atRiskHabits[0]._id
                                        ? 'Protecting…'
                                        : 'Freeze yesterday'}
                                </span>
                            </Button>
                        </section>
                    )}

                    {/* Interactive 7-Day Week Date Strip */}
                    {!viewArchived && (
                        <section className="week-strip-card" aria-label="Select day to view or backfill">
                            <div className="week-strip-grid" role="tablist" aria-label="Last 7 days">
                                {weekStripStats.map((day) => {
                                    const isSelected = day.dateStr === selectedDateStr;
                                    const isPerfect = day.scheduled > 0 && day.completed >= day.scheduled;
                                    const hasAny = day.completed > 0;
                                    return (
                                        <button
                                            key={day.dateStr}
                                            type="button"
                                            role="tab"
                                            aria-selected={isSelected}
                                            className={`week-day-pill ${
                                                isSelected ? 'week-day-pill-selected' : ''
                                            } ${day.isToday ? 'week-day-pill-today' : ''}`}
                                            onClick={() => setSelectedDateStr(day.dateStr)}
                                        >
                                            <span className="week-day-name">{day.weekdayShort}</span>
                                            <span className="week-day-num tabular-nums">{day.dayNum}</span>
                                            <span
                                                className={`week-day-dot ${
                                                    isPerfect
                                                        ? 'week-day-dot-perfect'
                                                        : hasAny
                                                          ? 'week-day-dot-partial'
                                                          : ''
                                                }`}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    );
                                })}
                            </div>

                            {!isSelectedToday && (
                                <div className="week-backfill-bar">
                                    <span className="week-backfill-label">
                                        <Calendar size={14} strokeWidth={1.5} aria-hidden="true" />
                                        <span>
                                            Backfilling{' '}
                                            <strong>
                                                {formatReadableDate(selectedDateStr, {
                                                    weekday: 'short',
                                                    month: 'short',
                                                    day: 'numeric',
                                                })}
                                            </strong>
                                        </span>
                                    </span>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setSelectedDateStr(todayStr)}
                                    >
                                        Back to Today
                                    </Button>
                                </div>
                            )}
                        </section>
                    )}

                    {/* Toolbar: Active/Archived + Group Toggle + Search + Category Tabs */}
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

                            <div className="dash-toolbar-right">
                                {!viewArchived && habits.length > 0 && (
                                    <button
                                        type="button"
                                        className={`dash-group-toggle ${
                                            groupByRoutine ? 'dash-group-toggle-active' : ''
                                        }`}
                                        onClick={() => setGroupByRoutine((g) => !g)}
                                        aria-pressed={groupByRoutine}
                                        title="Group habits by time of day"
                                    >
                                        <LayoutList size={14} strokeWidth={1.5} aria-hidden="true" />
                                        <span>{groupByRoutine ? 'By routine' : 'Flat list'}</span>
                                    </button>
                                )}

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
                                    description="Habits you archive will appear here and can be restored anytime."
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
                                <div className="empty-onboarding-wrap">
                                    <EmptyState
                                        icon={<Sprout size={20} strokeWidth={1.5} />}
                                        title="Build your first daily rhythm"
                                        description="Start small with 1–3 habits. Create a custom habit or add a proven starter template in one click."
                                        action={
                                            <Button
                                                variant="primary"
                                                size="md"
                                                onClick={() => setIsAddModalOpen(true)}
                                            >
                                                <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                                                <span>Create custom habit</span>
                                            </Button>
                                        }
                                    />

                                    <div className="starter-templates-section">
                                        <div className="starter-templates-head">
                                            <Sparkles size={14} strokeWidth={1.5} aria-hidden="true" />
                                            <span>Quick-start templates</span>
                                        </div>
                                        <div className="starter-templates-grid">
                                            {STARTER_TEMPLATES.map((tpl) => (
                                                <button
                                                    key={tpl.name}
                                                    type="button"
                                                    className="starter-template-card"
                                                    style={{ '--habit-accent': tpl.color }}
                                                    disabled={Boolean(creatingTemplate)}
                                                    onClick={() => handleAddFromTemplate(tpl)}
                                                >
                                                    <span className="starter-template-bar" aria-hidden="true" />
                                                    <div className="starter-template-body">
                                                        <span className="starter-template-name">{tpl.name}</span>
                                                        <span className="starter-template-meta">
                                                            {tpl.category} · {tpl.frequency}
                                                            {tpl.targetType === 'numeric'
                                                                ? ` · ${tpl.targetValue} ${tpl.unit}`
                                                                : ''}
                                                        </span>
                                                    </div>
                                                    <Plus size={16} strokeWidth={1.5} className="starter-template-plus" aria-hidden="true" />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )
                        ) : !viewArchived && groupByRoutine ? (
                            <div className="routine-groups-stack">
                                {groupedHabits.map((group) => {
                                    const GroupIcon = group.icon;
                                    const doneInGroup = group.items.filter((h) => {
                                        if (isSelectedToday) return h.isCompletedToday;
                                        const d = (h.last7Days || []).find(
                                            (x) => x.dateStr === selectedDateStr
                                        );
                                        return Boolean(d?.completed);
                                    }).length;

                                    return (
                                        <div key={group.key} className="routine-group">
                                            <div className="routine-group-header">
                                                <span className="routine-group-title">
                                                    <GroupIcon size={14} strokeWidth={1.5} aria-hidden="true" />
                                                    <span>{group.label}</span>
                                                </span>
                                                <span className="routine-group-count tabular-nums">
                                                    {doneInGroup}/{group.items.length}
                                                </span>
                                            </div>
                                            <div className="dash-rows-card">
                                                {group.items.map((habit) => (
                                                    <Habit
                                                        key={habit._id}
                                                        habit={habit}
                                                        selectedDateStr={selectedDateStr}
                                                        isSelectedToday={isSelectedToday}
                                                        onToggle={handleToggle}
                                                        onProgress={handleProgress}
                                                        onSelectDate={setSelectedDateStr}
                                                        onRestore={handleRestoreHabit}
                                                        isToggling={!!busyMap[habit._id]}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="dash-rows-card">
                                {filteredHabits.map((habit) => (
                                    <Habit
                                        key={habit._id}
                                        habit={habit}
                                        selectedDateStr={selectedDateStr}
                                        isSelectedToday={isSelectedToday}
                                        onToggle={handleToggle}
                                        onProgress={handleProgress}
                                        onSelectDate={setSelectedDateStr}
                                        onRestore={handleRestoreHabit}
                                        isToggling={!!busyMap[habit._id]}
                                    />
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Quick Achievements Shortcut Strip when habits exist */}
                    {!loading && !viewArchived && habits.length > 0 && metrics.allTimeBestStreak > 0 && (
                        <section className="dash-footer-hint" aria-label="Achievements shortcut">
                            <span className="dash-footer-hint-text">
                                <Trophy size={14} strokeWidth={1.5} aria-hidden="true" />
                                <span>
                                    Click any habit title to view its full 52-week GitHub streak grid and reflection notes.
                                </span>
                            </span>
                        </section>
                    )}
                </>
            )}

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
                                    maxLength={120}
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="form-group">
                                <label htmlFor="habit-desc">Identity / Motivation (optional)</label>
                                <input
                                    id="habit-desc"
                                    type="text"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Stay hydrated to keep energy high all day"
                                    maxLength={400}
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
                                            maxLength={30}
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
                                <label htmlFor="habit-time">Routine time</label>
                                <select
                                    id="habit-time"
                                    value={timeOfDay}
                                    onChange={(e) => setTimeOfDay(e.target.value)}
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
                                                color.toLowerCase() === preset.hex.toLowerCase()
                                                    ? 'selected'
                                                    : ''
                                            }`}
                                            style={{ backgroundColor: preset.hex }}
                                            onClick={() => setColor(preset.hex)}
                                            title={preset.label}
                                            aria-label={`Select color ${preset.label}`}
                                            aria-pressed={
                                                color.toLowerCase() === preset.hex.toLowerCase()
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
