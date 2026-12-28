const STRENGTH_LABELS = ['Unbreakable', 'Strong', 'Developing', 'Forming'];

/**
 * Maps backend strengthLevel strings (which include emoji) to clean text labels.
 */
export function formatStrengthLevel(strengthLevel) {
    if (!strengthLevel || typeof strengthLevel !== 'string') return '';
    const matched = STRENGTH_LABELS.find((label) =>
        strengthLevel.toLowerCase().includes(label.toLowerCase())
    );
    if (matched) return matched;
    return strengthLevel.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '').trim();
}

/**
 * Strips emoji from backend entry notes (e.g. "Streak Protected ❄️").
 */
export function formatEntryNote(note) {
    if (!note || typeof note !== 'string') return '';
    return note.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, '').trim();
}
