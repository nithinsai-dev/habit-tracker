/**
 * Curated habit color palette and safe CSS color lookup.
 * Each color is chosen for readability on both dark (#111113) and light (#FFFFFF) surfaces.
 */

export const HABIT_COLOR_PRESETS = [
    { hex: '#3ECF8E', label: 'Emerald' },
    { hex: '#8B7CFF', label: 'Violet' },
    { hex: '#22D3EE', label: 'Cyan' },
    { hex: '#F59E0B', label: 'Amber' },
    { hex: '#FB7185', label: 'Coral' },
    { hex: '#38BDF8', label: 'Sky' },
    { hex: '#FB923C', label: 'Orange' },
];

export const COLOR_HEX_LIST = HABIT_COLOR_PRESETS.map((c) => c.hex);

const VALID_HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export function resolveHabitColor(color) {
    if (typeof color === 'string' && VALID_HEX_REGEX.test(color.trim())) {
        return color.trim();
    }
    return '#3ECF8E';
}

export const TIME_OF_DAY_OPTIONS = [
    { value: 'morning', label: 'Morning' },
    { value: 'afternoon', label: 'Afternoon' },
    { value: 'evening', label: 'Evening' },
    { value: 'anytime', label: 'Anytime' },
];

export const TIME_OF_DAY_LABELS = {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    anytime: 'Anytime',
};
