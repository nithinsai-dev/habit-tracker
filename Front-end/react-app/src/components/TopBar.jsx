import { Link } from 'react-router-dom';
import { BarChart3, CheckSquare, LogOut, Moon, Sun, Trophy } from 'lucide-react';
import Button from './ui/Button.jsx';
import IconButton from './ui/IconButton.jsx';

function TopBar({
    userEmail,
    theme,
    onToggleTheme,
    onLogout,
    onOpenBadges,
    activeView,
    onSelectView,
}) {
    const nextThemeLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

    return (
        <header className="shell-header">
            <div className="shell-header-inner">
                <div className="shell-brand-group">
                    <Link to="/" className="shell-brand">
                        <span className="shell-brand-mark" aria-hidden="true" />
                        <span>HabitFlow</span>
                    </Link>

                    <nav className="shell-primary-nav" aria-label="Workspace views">
                        {onSelectView ? (
                            <>
                                <button
                                    type="button"
                                    className={`shell-nav-btn ${
                                        activeView === 'today' ? 'shell-nav-btn-active' : ''
                                    }`}
                                    onClick={() => onSelectView('today')}
                                    aria-current={activeView === 'today' ? 'page' : undefined}
                                >
                                    <CheckSquare size={14} strokeWidth={1.5} aria-hidden="true" />
                                    <span>Today</span>
                                </button>
                                <button
                                    type="button"
                                    className={`shell-nav-btn ${
                                        activeView === 'insights' ? 'shell-nav-btn-active' : ''
                                    }`}
                                    onClick={() => onSelectView('insights')}
                                    aria-current={activeView === 'insights' ? 'page' : undefined}
                                >
                                    <BarChart3 size={14} strokeWidth={1.5} aria-hidden="true" />
                                    <span>Insights</span>
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/" className="shell-nav-btn">
                                    <CheckSquare size={14} strokeWidth={1.5} aria-hidden="true" />
                                    <span>Today</span>
                                </Link>
                                <Link to="/?tab=insights" className="shell-nav-btn">
                                    <BarChart3 size={14} strokeWidth={1.5} aria-hidden="true" />
                                    <span>Insights</span>
                                </Link>
                            </>
                        )}
                    </nav>
                </div>

                <nav className="shell-actions" aria-label="Primary actions">
                    {onOpenBadges && (
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={onOpenBadges}
                            aria-label="Achievements"
                            title="View achievements"
                        >
                            <Trophy size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span className="shell-action-label">Achievements</span>
                        </Button>
                    )}

                    {userEmail && (
                        <span className="shell-user-email" title={userEmail}>
                            {userEmail}
                        </span>
                    )}

                    <IconButton
                        size="sm"
                        onClick={onToggleTheme}
                        aria-label={nextThemeLabel}
                        title={nextThemeLabel}
                    >
                        {theme === 'dark' ? (
                            <Sun size={16} strokeWidth={1.5} aria-hidden="true" />
                        ) : (
                            <Moon size={16} strokeWidth={1.5} aria-hidden="true" />
                        )}
                    </IconButton>

                    {onLogout && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={onLogout}
                            aria-label="Sign out"
                            title="Sign out"
                        >
                            <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span className="shell-logout-label">Sign out</span>
                        </Button>
                    )}
                </nav>
            </div>
        </header>
    );
}

export default TopBar;
