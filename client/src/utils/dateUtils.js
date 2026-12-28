/**
 * Timezone-safe local calendar date helpers ('YYYY-MM-DD').
 * Keeps browser and backend aligned on what "today" is regardless of server timezone.
 */

export function formatDateStr(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function getLocalTodayStr() {
    return formatDateStr(new Date());
}

/**
 * Parses a 'YYYY-MM-DD' string into a local noon Date so DST shifts never move the day.
 */
export function parseLocalDateStr(dateInput) {
    if (!dateInput) return new Date();
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
        const [y, m, d] = dateInput.trim().split('-').map(Number);
        return new Date(y, m - 1, d, 12, 0, 0, 0);
    }
    return new Date(dateInput);
}

export function formatReadableDate(dateInput, options = {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
}) {
    const d = parseLocalDateStr(dateInput);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, options);
}

/**
 * Returns the last `count` days ending on `todayStr` (inclusive), oldest -> newest.
 */
export function getRecentDays(todayStr = getLocalTodayStr(), count = 7) {
    const base = parseLocalDateStr(todayStr);
    const days = [];
    for (let i = count - 1; i >= 0; i--) {
        const d = new Date(base);
        d.setDate(base.getDate() - i);
        const dateStr = formatDateStr(d);
        days.push({
            date: d,
            dateStr,
            weekdayShort: d.toLocaleDateString(undefined, { weekday: 'short' }),
            dayNum: d.getDate(),
            isToday: dateStr === todayStr,
        });
    }
    return days;
}

export function isScheduledOnDate(dateStr, frequency = 'daily') {
    if (!frequency || frequency === 'daily') return true;
    const d = parseLocalDateStr(dateStr);
    const dow = d.getDay();
    if (frequency === 'weekdays') return dow >= 1 && dow <= 5;
    if (frequency === 'weekends') return dow === 0 || dow === 6;
    return true;
}
