import axios from "axios";
import { getLocalTodayStr } from "../utils/dateUtils.js";

// In production builds, default to same-origin relative URLs ("/api/...") so Vercel Services
// routes frontend and backend seamlessly on one domain without cross-origin CORS issues.
const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:3000")
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    // Automatically attach the browser's local date ('YYYY-MM-DD') to habit API requests
    // so server-side streak and "today" calculations match the user's timezone.
    if (typeof config.url === 'string' && config.url.startsWith('/api/habits')) {
        const localToday = getLocalTodayStr();
        config.params = { today: localToday, ...(config.params || {}) };
    }

    return config;
}, (error) => {
    return Promise.reject(error);
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
                localStorage.removeItem('token');
                localStorage.removeItem('userEmail');
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
