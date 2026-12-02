import TopBar from './TopBar.jsx';
import Footer from './Footer.jsx';

function AppShell({
    children,
    userEmail,
    theme,
    onToggleTheme,
    onLogout,
    onOpenBadges,
}) {
    return (
        <div className="shell-root">
            <TopBar
                userEmail={userEmail}
                theme={theme}
                onToggleTheme={onToggleTheme}
                onLogout={onLogout}
                onOpenBadges={onOpenBadges}
            />
            <main className="shell-main">
                <div className="shell-container">{children}</div>
            </main>
            <Footer />
        </div>
    );
}

export default AppShell;
