import { useState, useEffect, useCallback, useMemo } from 'react';
import { AlertCircle, BarChart3, CheckCircle2, Flame, Layers, Sparkles } from 'lucide-react';
import api from '../api/axios.js';
import ContributionGrid from './ContributionGrid.jsx';
import AnalyticsChart from './AnalyticsChart.jsx';
import Button from './ui/Button.jsx';
import EmptyState from './ui/EmptyState.jsx';
import Skeleton from './ui/Skeleton.jsx';
import Stat from './ui/Stat.jsx';

function InsightsView() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchAnalytics = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.get('/api/habits/analytics');
            setData(res.data);
        } catch (err) {
            console.error('Failed to fetch analytics:', err);
            setError('Could not load your insights. Check your connection and try again.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        api.get('/api/habits/analytics')
            .then((res) => {
                if (active) {
                    setData(res.data);
                    setError('');
                }
            })
            .catch((err) => {
                if (active) {
                    console.error('Failed to fetch analytics:', err);
                    setError('Could not load your insights. Check your connection and try again.');
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const weekdayInsight = useMemo(() => {
        if (!data?.dayOfWeek) return '';
        const entries = Object.entries(data.dayOfWeek);
        const total = entries.reduce((sum, [, v]) => sum + v, 0);
        if (total === 0) return 'Complete a few habits to unlock your weekday consistency pattern.';
        const sorted = [...entries].sort((a, b) => b[1] - a[1]);
        const strongest = sorted[0];
        const weakest = sorted[sorted.length - 1];
        if (strongest[1] === weakest[1]) {
            return 'Steady pace across every day of the week.';
        }
        return `Strongest on ${strongest[0]} (${strongest[1]}) · Lowest on ${weakest[0]} (${weakest[1]})`;
    }, [data]);

    if (loading) {
        return (
            <div className="insights-page" aria-label="Loading insights">
                <Skeleton variant="card" />
                <Skeleton variant="card" className="detail-skeleton-heatmap" />
                <div className="detail-lower-grid">
                    <Skeleton variant="card" />
                    <Skeleton variant="card" />
                </div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <EmptyState
                icon={<AlertCircle size={20} strokeWidth={1.5} />}
                title="Failed to load insights"
                description={error || 'Unable to compute analytics right now.'}
                action={
                    <Button variant="secondary" size="sm" onClick={fetchAnalytics}>
                        Retry
                    </Button>
                }
            />
        );
    }

    const summary = data.summary || {
        totalCompletions: 0,
        activeHabitsCount: 0,
        perfectDays30: 0,
        avgCompletionRate30: 0,
    };

    const monthlyEntries = Object.entries(data.monthly || {});
    const maxMonthly = Math.max(...monthlyEntries.map(([, v]) => v), 1);

    const categoryEntries = Object.entries(data.categories || {}).sort((a, b) => b[1] - a[1]);
    const totalCatCompletions = categoryEntries.reduce((sum, [, v]) => sum + v, 0) || 1;

    return (
        <div className="insights-page">
            <section className="detail-stats-strip" aria-label="Overall consistency summary">
                <Stat
                    label="Total check-ins"
                    value={summary.totalCompletions}
                    icon={<CheckCircle2 size={16} strokeWidth={1.5} />}
                    accent={summary.totalCompletions > 0}
                />
                <div className="dash-stats-divider" aria-hidden="true" />
                <Stat
                    label="Perfect days (30d)"
                    value={summary.perfectDays30}
                    icon={<Sparkles size={16} strokeWidth={1.5} />}
                />
                <div className="dash-stats-divider" aria-hidden="true" />
                <Stat
                    label="30-day avg rate"
                    value={`${summary.avgCompletionRate30}%`}
                    icon={<Flame size={16} strokeWidth={1.5} />}
                />
                <div className="dash-stats-divider" aria-hidden="true" />
                <Stat
                    label="Active habits"
                    value={summary.activeHabitsCount}
                    icon={<Layers size={16} strokeWidth={1.5} />}
                />
            </section>

            {/* All-Habits 52-Week GitHub Contribution Grid */}
            <section className="detail-card detail-heatmap-hero" aria-label="All habits yearly contribution grid">
                <div className="insights-section-head">
                    <div>
                        <h2 className="detail-section-title">Yearly activity map</h2>
                        <p className="insights-section-sub">
                            Combined daily check-ins across all your habits
                        </p>
                    </div>
                </div>
                <ContributionGrid mode="global" dailyTotals={data.dailyTotals || {}} />
            </section>

            <div className="detail-lower-grid">
                {/* Weekday Pattern */}
                <section className="detail-card" aria-label="Completions by weekday">
                    <AnalyticsChart
                        dayOfWeekStats={data.dayOfWeek || {}}
                        title="Day-of-week consistency"
                    />
                    {weekdayInsight && (
                        <p className="insights-callout">{weekdayInsight}</p>
                    )}
                </section>

                {/* Monthly Trend & Category Split */}
                <div className="insights-right-stack">
                    <section className="detail-card" aria-label="6-month trend">
                        <div className="detail-card-header">
                            <h2 className="detail-section-title">6-month trend</h2>
                            <BarChart3 size={16} strokeWidth={1.5} className="muted-icon" aria-hidden="true" />
                        </div>
                        <div className="insights-month-bars">
                            {monthlyEntries.map(([monthLabel, count]) => {
                                const pct = count > 0 ? Math.max(8, Math.round((count / maxMonthly) * 100)) : 4;
                                return (
                                    <div key={monthLabel} className="insights-month-row">
                                        <span className="insights-month-label">{monthLabel}</span>
                                        <div className="insights-bar-track">
                                            <div
                                                className={`insights-bar-fill ${
                                                    count > 0 ? 'insights-bar-filled' : ''
                                                }`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <span className="insights-month-val tabular-nums">{count}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    <section className="detail-card" aria-label="Category breakdown">
                        <div className="detail-card-header">
                            <h2 className="detail-section-title">Category focus</h2>
                            <span className="detail-section-meta tabular-nums">
                                {categoryEntries.length}{' '}
                                {categoryEntries.length === 1 ? 'category' : 'categories'}
                            </span>
                        </div>
                        {categoryEntries.length === 0 ? (
                            <p className="detail-empty-timeline">
                                Log your first check-in to see which life areas get the most momentum.
                            </p>
                        ) : (
                            <div className="insights-month-bars">
                                {categoryEntries.map(([cat, count]) => {
                                    const pct = Math.round((count / totalCatCompletions) * 100);
                                    return (
                                        <div key={cat} className="insights-month-row">
                                            <span className="insights-month-label">{cat}</span>
                                            <div className="insights-bar-track">
                                                <div
                                                    className="insights-bar-fill insights-bar-filled"
                                                    style={{ width: `${Math.max(6, pct)}%` }}
                                                />
                                            </div>
                                            <span className="insights-month-val tabular-nums">
                                                {pct}%
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}

export default InsightsView;
