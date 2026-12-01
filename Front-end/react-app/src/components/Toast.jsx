import { useState, useCallback } from 'react';
import { AlertCircle, Check, Info, X } from 'lucide-react';
import { ToastContext } from '../context/ToastContext.js';

function getToastIcon(type) {
    if (type === 'success') return <Check size={14} strokeWidth={1.5} aria-hidden="true" />;
    if (type === 'error') return <AlertCircle size={14} strokeWidth={1.5} aria-hidden="true" />;
    return <Info size={14} strokeWidth={1.5} aria-hidden="true" />;
}

export const ToastProvider = ({ children }) => {
    const [toasts, setToasts] = useState([]);

    const addToast = useCallback((message, type = 'info', duration = 3500) => {
        const id = Date.now() + Math.random();
        setToasts((prev) => [...prev, { id, message, type }]);

        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
    }, []);

    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const toast = {
        success: (msg, dur) => addToast(msg, 'success', dur),
        error: (msg, dur) => addToast(msg, 'error', dur),
        info: (msg, dur) => addToast(msg, 'info', dur),
    };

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
