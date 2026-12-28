import { AlertCircle, Moon, Sun } from 'lucide-react';
import IconButton from './ui/IconButton.jsx';
import useTheme from '../hooks/useTheme.js';

function AuthLayout({ title, subtitle, error, children, footer }) {
    const [theme, setTheme] = useTheme();
    const nextThemeLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

    return (
        <div className="auth-shell">
            <div className="auth-topbar">
                <IconButton
                    size="sm"
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    aria-label={nextThemeLabel}
                    title={nextThemeLabel}
                >
                    {theme === 'dark' ? (
                        <Sun size={16} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                        <Moon size={16} strokeWidth={1.5} aria-hidden="true" />
                    )}
                </IconButton>
            </div>

            <main className="auth-main">
                <div className="auth-card">
                    <header className="auth-card-header">
                        <span className="auth-wordmark">HabitFlow</span>
                        <h1 className="auth-title">{title}</h1>
                        {subtitle && <p className="auth-subtitle">{subtitle}</p>}
                    </header>

                    {error && (
                        <div className="auth-error-banner" role="alert">
                            <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                    )}

                    {children}

                    {footer && <div className="auth-footer">{footer}</div>}
                </div>
            </main>
        </div>
    );
}

export default AuthLayout;
