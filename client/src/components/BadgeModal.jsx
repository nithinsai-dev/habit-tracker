import { useState, useEffect, useCallback } from 'react';
import {
    AlertCircle,
    Award,
    Check,
    Crown,
    Flame,
    Globe,
    Landmark,
    Layers,
    Shield,
    Sprout,
    Target,
    Trophy,
    X,
    Zap,
} from 'lucide-react';
import api from '../api/axios.js';
import Button from './ui/Button.jsx';
import IconButton from './ui/IconButton.jsx';
import Skeleton from './ui/Skeleton.jsx';

const BADGE_ICONS = {
    first_step: Sprout,
    spark: Flame,
    momentum: Zap,
    iron_will: Shield,
    habit_master: Crown,
    century_club: Award,
    dedication: Target,
    centurion: Landmark,
    renaissance: Globe,
    multitasker: Layers,
};

function BadgeModal({ isOpen, onClose }) {
    const [badges, setBadges] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const loadBadges = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.get('/api/habits/badges');
            setBadges(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Failed to fetch badges', err);
            setError('Failed to load achievements.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;

        (async () => {
            setLoading(true);
            setError('');
            try {
                const res = await api.get('/api/habits/badges');
                if (active) {
                    setBadges(Array.isArray(res.data) ? res.data : []);
                }
            } catch (err) {
                console.error('Failed to fetch badges', err);
                if (active) {
                    setError('Failed to load achievements.');
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        })();

        return () => {
            active = false;
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const unlockedCount = badges.filter((b) => b.unlocked).length;
    const totalCount = badges.length;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                className="modal-card badge-modal-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="badges-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <div className="badge-header-info">
                        <Trophy size={16} strokeWidth={1.5} aria-hidden="true" />
                        <h3 id="badges-modal-title">Achievements</h3>
                        {!loading && !error && (
                            <span className="badge-counter-pill tabular-nums">
                                {unlockedCount} / {totalCount}
                            </span>
                        )}
                    </div>
                    <IconButton
                        size="sm"
                        variant="ghost"
                        onClick={onClose}
                        aria-label="Close achievements"
                    >
                        <X size={16} strokeWidth={1.5} aria-hidden="true" />
                    </IconButton>
                </div>

                <div className="modal-body">
                    {loading ? (
                        <div className="badges-skeleton-grid" aria-label="Loading achievements">
                            <Skeleton variant="card" />
                            <Skeleton variant="card" />
                            <Skeleton variant="card" />
                            <Skeleton variant="card" />
                        </div>
                    ) : error ? (
                        <div className="modal-error-state">
                            <AlertCircle size={20} strokeWidth={1.5} aria-hidden="true" />
                            <p>{error}</p>
                            <Button variant="secondary" size="sm" onClick={loadBadges}>
                                Retry
                            </Button>
                        </div>
                    ) : (
                        <div className="badges-grid">
                            {badges.map((badge) => {
                                const IconComponent = BADGE_ICONS[badge.id] || Trophy;
                                return (
                                    <div
                                        key={badge.id}
                                        className={`badge-card ${
                                            badge.unlocked ? 'badge-unlocked' : 'badge-locked'
                                        }`}
                                    >
                                        <div className="badge-icon-wrapper" aria-hidden="true">
                                            <IconComponent size={20} strokeWidth={1.5} />
                                        </div>

                                        <div className="badge-info">
                                            <div className="badge-title-row">
                                                <h4 className="badge-title">{badge.title}</h4>
                                                {badge.unlocked ? (
                                                    <span className="badge-status-tag">
                                                        <Check size={12} strokeWidth={1.5} aria-hidden="true" />
                                                        Unlocked
                                                    </span>
                                                ) : (
                                                    <span className="badge-progress-text tabular-nums">
                                                        {badge.progress} / {badge.maxProgress}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="badge-desc">{badge.description}</p>

                                            {!badge.unlocked && (
                                                <progress
                                                    className="badge-progress-native"
                                                    value={badge.progress}
                                                    max={badge.maxProgress || 1}
                                                    aria-label={`${badge.title} progress`}
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="modal-footer">
                    <Button variant="secondary" size="sm" onClick={onClose}>
                        Close
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default BadgeModal;
