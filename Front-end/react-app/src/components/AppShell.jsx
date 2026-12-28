import TopBar from './TopBar.jsx';
import Footer from './Footer.jsx';

function AppShell({
    children,
    userEmail,
    theme,
    onToggleTheme,
    onLogout,
    onOpenBadges,
    activeView,
    onSelectView,
}) {
    return (
        <div className="shell-root">
            <TopBar
                userEmail={userEmail}
                theme={theme}
                onToggleTheme={onToggleTheme}
                onLogout={onLogout}
                onOpenBadges={onOpenBadges}
                activeView={activeView}
                onSelectView={onSelectView}
            />
            <main className="shell-main">
                <div className="shell-container">{children}</div>
            </main>
            <Footer />
        </div>
    );
}

export default AppShell;
