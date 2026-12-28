import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { AlertCircle, Check, Info, RotateCcw, X } from 'lucide-react';
import { ToastContext } from '../context/ToastContext.js';

function getToastIcon(type) {
    if (type === 'success') return <Check size={14} strokeWidth={1.5} aria-hidden="true" />;
    if (type === 'error') return <AlertCircle size={14} strokeWidth={1.5} aria-hidden="true" />;
    return <Info size={14} strokeWidth={1.5} aria-hidden="true" />;
}

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);
    const timersRef = useRef(new Map());

    useEffect(() => {
        const timers = timersRef.current;
        return () => {
            timers.forEach((timerId) => clearTimeout(timerId));
            timers.clear();
        };
    }, []);

    const removeToast = useCallback((id) => {
        const timerId = timersRef.current.get(id);
        if (timerId) {
            clearTimeout(timerId);
            timersRef.current.delete(id);
        }
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const addToast = useCallback(
        (message, type = 'info', optionsOrDuration = 3500) => {
            const opts =
                typeof optionsOrDuration === 'number'
                    ? { duration: optionsOrDuration }
                    : optionsOrDuration || {};
            const duration = opts.duration ?? (opts.onAction ? 5000 : 3500);
            const id = Date.now() + Math.random();

            setToasts((prev) => [
                ...prev.slice(-3), // Cap visible stack so toasts never flood the screen
                {
                    id,
                    message,
                    type,
                    actionLabel: opts.actionLabel || null,
                    onAction: typeof opts.onAction === 'function' ? opts.onAction : null,
                },
            ]);

            const timerId = setTimeout(() => {
                timersRef.current.delete(id);
                setToasts((prev) => prev.filter((t) => t.id !== id));
            }, duration);
            timersRef.current.set(id, timerId);
        },
        []
    );

    // Memoize toast API so its object reference stays stable across re-renders
    // (prevents consumers' useEffect([..., toast]) hooks from re-running on every notification)
    const toast = useMemo(
        () => ({
            success: (msg, opts) => addToast(msg, 'success', opts),
            error: (msg, opts) => addToast(msg, 'error', opts),
            info: (msg, opts) => addToast(msg, 'info', opts),
        }),
        [addToast]
    );

    return (
        <ToastContext.Provider value={toast}>
            {children}
            <div className="toast-container" role="status" aria-live="polite" aria-atomic="true">
                {toasts.map((t) => (
                    <div key={t.id} className={`toast-item toast-${t.type}`}>
                        <span className="toast-icon" aria-hidden="true">
                            {getToastIcon(t.type)}
                        </span>
                        <span className="toast-message">{t.message}</span>
                        {t.onAction && t.actionLabel && (
                            <button
                                type="button"
                                className="toast-action-btn"
                                onClick={() => {
                                    t.onAction();
                                    removeToast(t.id);
                                }}
                            >
                                <RotateCcw size={12} strokeWidth={1.5} aria-hidden="true" />
                                <span>{t.actionLabel}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            className="toast-close"
                            onClick={() => removeToast(t.id)}
                            aria-label="Dismiss notification"
                        >
                            <X size={14} strokeWidth={1.5} aria-hidden="true" />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export default ToastProvider;
