import express from "express";
import mongoose from "mongoose";
import Habit from "../models/habit.js";
import User from "../models/User.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { computeUserBadges } from "../utils/badgeEngine.js";

const router = express.Router();

router.use(authMiddleware);

const DATE_STR_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_FREQUENCIES = new Set(["daily", "weekdays", "weekends"]);
const VALID_CATEGORIES = new Set(["Career", "Health", "Fitness", "Finance", "Learning", "General"]);
const VALID_TIME_OF_DAY = new Set(["morning", "afternoon", "evening", "anytime"]);
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Parse a 'YYYY-MM-DD' string into a local noon Date so DST transitions never shift the calendar day
const dateStrToLocalDate = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
};

// Format Date or 'YYYY-MM-DD' string into canonical 'YYYY-MM-DD'
const toDateStr = (dateInput) => {
    if (!dateInput) return "";
    if (typeof dateInput === "string" && DATE_STR_REGEX.test(dateInput.trim())) {
        const trimmed = dateInput.trim();
        const [y, m, d] = trimmed.split("-").map(Number);
        const check = new Date(y, m - 1, d, 12, 0, 0, 0);
        if (
            check.getFullYear() === y &&
            check.getMonth() === m - 1 &&
            check.getDate() === d
        ) {
            return trimmed;
        }
        return "";
    }
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

// Resolve the client's local "today" if passed via query/body, falling back to server local date
const resolveTodayStr = (candidate) => {
    const parsed = toDateStr(candidate);
    return parsed || toDateStr(new Date());
};

// Helper to get previous date string (1 day before)
const getPrevDateStr = (dateStr) => {
    const date = dateStrToLocalDate(dateStr);
    date.setDate(date.getDate() - 1);
    return toDateStr(date);
};

// Determine if a date is a scheduled day for a given habit frequency
const isScheduledDay = (dateInput, frequency = "daily") => {
    if (!frequency || frequency === "daily") return true;
    const ds = toDateStr(dateInput);
    if (!ds) return true;
    const d = dateStrToLocalDate(ds);
    const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    if (frequency === "weekdays") {
        return dayOfWeek >= 1 && dayOfWeek <= 5;
    }
    if (frequency === "weekends") {
        return dayOfWeek === 0 || dayOfWeek === 6;
    }
    return true;
};

// Step backward to the previous scheduled date according to habit frequency
const getPrevScheduledDateStr = (dateStr, frequency = "daily") => {
    let cursor = getPrevDateStr(dateStr);
    if (!frequency || frequency === "daily") return cursor;
    let safety = 0;
    while (!isScheduledDay(cursor, frequency) && safety < 14) {
        cursor = getPrevDateStr(cursor);
        safety++;
    }
    return cursor;
};

// Get the most recent scheduled date on or before dateStr
const getLastScheduledDateOnOrBefore = (dateStr, frequency = "daily") => {
    let cursor = dateStr;
    if (!frequency || frequency === "daily") return cursor;
    let safety = 0;
    while (!isScheduledDay(cursor, frequency) && safety < 14) {
        cursor = getPrevDateStr(cursor);
        safety++;
    }
    return cursor;
};

// Single source of truth for whether an entry satisfies completion criteria
const isEntryCompleted = (entry, habit) => {
    if (!entry) return false;
    if (entry.isFreeze) return true;
    if (habit.targetType === "numeric") {
        return (entry.value || 0) >= (habit.targetValue || 1);
    }
    return (entry.value ?? 1) > 0;
};

// Validate MongoDB ObjectId params cleanly so bad IDs return 400 instead of 500 CastError
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// Load user and reset monthly streak freezes on the SAME document instance (prevents stale overwrites)
const getOrResetUserWithFreezes = async (userId, todayStr) => {
    const user = await User.findById(userId);
    if (!user) return null;

    const now = todayStr ? dateStrToLocalDate(todayStr) : new Date();
    const lastReset = user.lastFreezeResetDate ? new Date(user.lastFreezeResetDate) : new Date(0);

    if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
        user.streakFreezesAvailable = 2;
        user.lastFreezeResetDate = now;
        await user.save();
    }

    return user;
};

// Calculate streak, bestStreak, habit strength, and completion info relative to referenceDate
const computeHabitStats = (habit, referenceDate = new Date()) => {
    const todayStr = toDateStr(referenceDate) || toDateStr(new Date());
    const refLocalDate = dateStrToLocalDate(todayStr);
    const frequency = habit.frequency || "daily";

    const isTodayScheduled = isScheduledDay(todayStr, frequency);
    const prevScheduledStr = getPrevScheduledDateStr(todayStr, frequency);
    const lastScheduledOnOrBeforeTodayStr = getLastScheduledDateOnOrBefore(todayStr, frequency);

    const rawEntries = habit.entries || [];
    const dateSet = new Set();
    const entryMap = new Map();

    rawEntries.forEach((entry) => {
        const ds = entry.dateStr || toDateStr(entry.date);
        if (ds) {
            entryMap.set(ds, entry);
            if (isEntryCompleted(entry, habit)) {
                dateSet.add(ds);
            }
        }
    });

    const todayEntry = entryMap.get(todayStr);
    const todayValue = todayEntry ? (todayEntry.value || 0) : 0;
    const isCompletedToday = dateSet.has(todayStr);

    // Compute active current streak
    let currentStreak = 0;
    let checkDateStr = null;

    if (isCompletedToday) {
        checkDateStr = todayStr;
    } else if (isTodayScheduled) {
        if (dateSet.has(prevScheduledStr)) {
            checkDateStr = prevScheduledStr;
        }
    } else if (dateSet.has(lastScheduledOnOrBeforeTodayStr)) {
        checkDateStr = lastScheduledOnOrBeforeTodayStr;
    }

    if (checkDateStr) {
        let cursor = checkDateStr;
        while (dateSet.has(cursor)) {
            currentStreak++;
            cursor = getPrevScheduledDateStr(cursor, frequency);
        }
    }

    // Compute all-time best streak purely from entry history so accidental check + undo never inflates it
    const sortedDates = Array.from(dateSet).sort();
    let maxStreak = 0;
    let runningStreak = 0;
    let prevDate = null;

    for (const dStr of sortedDates) {
        if (!prevDate) {
            runningStreak = 1;
        } else {
            const expectedPrev = getPrevScheduledDateStr(dStr, frequency);
            if (prevDate >= expectedPrev) {
                runningStreak++;
            } else {
                runningStreak = 1;
            }
        }
        if (runningStreak > maxStreak) {
            maxStreak = runningStreak;
        }
        prevDate = dStr;
    }

    const bestStreak = Math.max(maxStreak, currentStreak);
    const lastCompletedDateStr = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null;

    // Last 7 days history array (includes value & note so the interactive dashboard strip can display/backfill)
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(refLocalDate);
        d.setDate(refLocalDate.getDate() - i);
        const ds = toDateStr(d);
        const entry = entryMap.get(ds);
        last7Days.push({
            dateStr: ds,
            completed: dateSet.has(ds),
            isFreeze: entry?.isFreeze || false,
            isScheduled: isScheduledDay(ds, frequency),
            value: entry ? (entry.value || 0) : 0,
            note: entry?.note || ""
        });
    }

    // 30-day completion rate: only score scheduled days so rest-day check-ins cannot distort the percentage
    let scheduledIn30Days = 0;
    let completedScheduledIn30Days = 0;
    for (let i = 0; i < 30; i++) {
        const d = new Date(refLocalDate);
        d.setDate(refLocalDate.getDate() - i);
        const ds = toDateStr(d);
        if (isScheduledDay(ds, frequency)) {
            scheduledIn30Days++;
            if (dateSet.has(ds)) {
                completedScheduledIn30Days++;
            }
        }
    }
    const denominator30 = scheduledIn30Days > 0 ? scheduledIn30Days : 30;
    const completionRate30 = Math.min(100, Math.round((completedScheduledIn30Days / denominator30) * 100));

    // 60-day Habit Strength / Consistency Score with Recency Weighting (scheduled days only)
    let earnedStrengthPoints = 0;
    let maxStrengthPoints = 0;
    for (let i = 0; i < 60; i++) {
        const d = new Date(refLocalDate);
        d.setDate(refLocalDate.getDate() - i);
        const ds = toDateStr(d);
        const weight = i < 14 ? 2 : 1;
        if (isScheduledDay(ds, frequency)) {
            maxStrengthPoints += weight;
            if (dateSet.has(ds)) {
                earnedStrengthPoints += weight;
            }
        }
    }
    if (maxStrengthPoints === 0) maxStrengthPoints = 74;
    const habitStrength = Math.min(100, Math.round((earnedStrengthPoints / maxStrengthPoints) * 100));

    let strengthLevel = "Forming";
    if (habitStrength >= 75) strengthLevel = "Unbreakable";
    else if (habitStrength >= 50) strengthLevel = "Strong";
    else if (habitStrength >= 25) strengthLevel = "Developing";

    // Previous scheduled day can be frozen only if missed AND the scheduled day before it was completed
    const lastScheduledDayToFreeze = isTodayScheduled ? prevScheduledStr : lastScheduledOnOrBeforeTodayStr;
    const dayBeforeThatScheduled = getPrevScheduledDateStr(lastScheduledDayToFreeze, frequency);
    const canFreezeYesterday = !dateSet.has(lastScheduledDayToFreeze) && dateSet.has(dayBeforeThatScheduled);

    return {
        isCompletedToday,
        todayValue,
        currentStreak,
        bestStreak,
        lastCompletedDateStr,
        totalCompletions: dateSet.size,
        last7Days,
        completionRate30,
        habitStrength,
        strengthLevel,
        canFreezeYesterday,
        targetFreezeDateStr: lastScheduledDayToFreeze
    };
};

// Keep response shape identical across every habit endpoint
const serializeHabit = (habit, todayStr, extra = {}) => {
    const stats = computeHabitStats(habit, todayStr);
    const raw = typeof habit.toObject === "function" ? habit.toObject() : habit;
    return {
        ...raw,
        timeOfDay: raw.timeOfDay || "anytime",
        completed: stats.isCompletedToday,
        isCompletedToday: stats.isCompletedToday,
        todayValue: stats.todayValue,
        streak: stats.currentStreak,
        bestStreak: stats.bestStreak,
        totalCompletions: stats.totalCompletions,
        completionRate30: stats.completionRate30,
        habitStrength: stats.habitStrength,
        strengthLevel: stats.strengthLevel,
        canFreezeYesterday: stats.canFreezeYesterday,
        last7Days: stats.last7Days,
        ...extra
    };
};

// Sync persisted summary fields on the Habit document from live computed stats
const syncHabitSummaryFields = (habit, stats) => {
    habit.streak = stats.currentStreak;
    habit.bestStreak = stats.bestStreak;
    habit.completed = stats.isCompletedToday;
    habit.lastCompletedDate = stats.lastCompletedDateStr
        ? dateStrToLocalDate(stats.lastCompletedDateStr)
        : null;
};

// Compute day-of-week counts using only actually completed entries and timezone-safe dateStr
const computeDayOfWeekStats = (habit) => {
    const dayCounts = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    (habit.entries || []).forEach((entry) => {
        if (!isEntryCompleted(entry, habit)) return;
        const ds = entry.dateStr || toDateStr(entry.date);
        if (!ds) return;
        const d = dateStrToLocalDate(ds);
        const dayName = dayNames[d.getDay()];
        if (dayCounts[dayName] !== undefined) {
            dayCounts[dayName]++;
        }
    });
    return dayCounts;
};

// GET all habits for the logged-in user (Supports ?archived=true/false&today=YYYY-MM-DD)
router.get("/", async (req, res) => {
    try {
        const isArchivedQuery = req.query.archived === "true";
        const todayStr = resolveTodayStr(req.query.today);

        const [habits, user] = await Promise.all([
            Habit.find({ userId: req.userId, isArchived: isArchivedQuery }).sort({ createdAt: -1 }),
            getOrResetUserWithFreezes(req.userId, todayStr)
        ]);

        const enriched = habits.map((habit) => serializeHabit(habit, todayStr));

        res.json({
            habits: enriched,
            streakFreezesAvailable: user ? user.streakFreezesAvailable : 0
        });
    } catch (err) {
        console.error("GET /habits error:", err.message);
        res.status(500).json({ message: "Failed to fetch habits" });
    }
});

// GET badges and milestone achievements
router.get("/badges", async (req, res) => {
    try {
        const todayStr = resolveTodayStr(req.query.today);
        const habits = await Habit.find({ userId: req.userId });
        const badges = computeUserBadges(habits, (habit) => computeHabitStats(habit, todayStr));
        res.json(badges);
    } catch (err) {
        console.error("GET /habits/badges error:", err.message);
        res.status(500).json({ message: "Failed to fetch badges" });
    }
});

// GET analytics breakdown (Day of week, monthly trends, categories, and dailyTotals for overall heatmap)
router.get("/analytics", async (req, res) => {
    try {
        const todayStr = resolveTodayStr(req.query.today);
        const refDate = dateStrToLocalDate(todayStr);
        const habits = await Habit.find({ userId: req.userId });

        const dayCounts = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
        const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const categoryCounts = {};
        const dailyTotals = {};

        // Deterministic last-6-months buckets independent of OS/ICU locale
        const monthlyCounts = {};
        const monthlyKeyMap = new Map();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
            const ymKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            const label = `${MONTH_NAMES[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
            monthlyKeyMap.set(ymKey, label);
            monthlyCounts[label] = 0;
        }

        let totalCompletions = 0;
        const activeHabits = habits.filter((h) => !h.isArchived);

        habits.forEach((habit) => {
            (habit.entries || []).forEach((entry) => {
                if (!isEntryCompleted(entry, habit)) return;
                const ds = entry.dateStr || toDateStr(entry.date);
                if (!ds) return;

                totalCompletions++;
                dailyTotals[ds] = (dailyTotals[ds] || 0) + 1;

                const d = dateStrToLocalDate(ds);
                const dayName = dayNames[d.getDay()];
                if (dayCounts[dayName] !== undefined) {
                    dayCounts[dayName]++;
                }

                const ymKey = ds.slice(0, 7);
                const monthLabel = monthlyKeyMap.get(ymKey);
                if (monthLabel !== undefined) {
                    monthlyCounts[monthLabel]++;
                }

                const cat = habit.category || "General";
                categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
            });
        });

        // Count "perfect days" in the last 30 days (days where every scheduled active habit was completed)
        let perfectDays30 = 0;
        if (activeHabits.length > 0) {
            const activeCompletedSets = activeHabits.map((h) => {
                const set = new Set();
                (h.entries || []).forEach((entry) => {
                    if (isEntryCompleted(entry, h)) {
                        const ds = entry.dateStr || toDateStr(entry.date);
                        if (ds) set.add(ds);
                    }
                });
                return { habit: h, set };
            });

            for (let i = 0; i < 30; i++) {
                const d = new Date(refDate);
                d.setDate(refDate.getDate() - i);
                const ds = toDateStr(d);
                const scheduledForDay = activeCompletedSets.filter(({ habit }) =>
                    isScheduledDay(ds, habit.frequency || "daily")
                );
                if (
                    scheduledForDay.length > 0 &&
                    scheduledForDay.every(({ set }) => set.has(ds))
                ) {
                    perfectDays30++;
                }
            }
        }

        // Compute average 30-day completion rate across active habits
        const avgCompletionRate30 = activeHabits.length > 0
            ? Math.round(
                activeHabits.reduce((sum, h) => sum + computeHabitStats(h, todayStr).completionRate30, 0) /
                activeHabits.length
            )
            : 0;

        res.json({
            dayOfWeek: dayCounts,
            monthly: monthlyCounts,
            categories: categoryCounts,
            dailyTotals,
            summary: {
                totalCompletions,
                activeHabitsCount: activeHabits.length,
                perfectDays30,
                avgCompletionRate30
            }
        });
    } catch (err) {
        console.error("GET /habits/analytics error:", err.message);
        res.status(500).json({ message: "Failed to fetch analytics" });
    }
});

// GET single habit detail with full analytics
router.get("/:id", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const todayStr = resolveTodayStr(req.query.today);
        const [habit, user] = await Promise.all([
            Habit.findOne({ _id: req.params.id, userId: req.userId }),
            getOrResetUserWithFreezes(req.userId, todayStr)
        ]);

        if (!habit) {
            return res.status(404).json({ message: "Habit not found" });
        }

        res.json(
            serializeHabit(habit, todayStr, {
                dayOfWeekStats: computeDayOfWeekStats(habit),
                streakFreezesAvailable: user ? user.streakFreezesAvailable : 0
            })
        );
    } catch (err) {
        console.error("GET /habits/:id error:", err.message);
        res.status(500).json({ message: "Failed to fetch habit detail" });
    }
});

// CREATE a new habit
router.post("/", async (req, res) => {
    try {
        const {
            name,
            description,
            category,
            color,
            frequency,
            timeOfDay,
            targetType,
            targetValue,
            unit,
            today
        } = req.body || {};

        if (!name || typeof name !== "string" || !name.trim()) {
            return res.status(400).json({ message: "Habit name is required" });
        }

        const cleanType = targetType === "numeric" ? "numeric" : "boolean";
        const cleanCategory = VALID_CATEGORIES.has(category) ? category : "General";
        const cleanFrequency = VALID_FREQUENCIES.has(frequency) ? frequency : "daily";
        const cleanTimeOfDay = VALID_TIME_OF_DAY.has(timeOfDay) ? timeOfDay : "anytime";
        const todayStr = resolveTodayStr(today || req.query.today);

        const habit = new Habit({
            name: name.trim(),
            description: typeof description === "string" ? description.trim() : "",
            category: cleanCategory,
            color: typeof color === "string" && color.trim() ? color.trim() : "#3ECF8E",
            frequency: cleanFrequency,
            timeOfDay: cleanTimeOfDay,
            targetType: cleanType,
            targetValue: cleanType === "numeric" ? Math.max(1, Number(targetValue) || 1) : 1,
            unit: cleanType === "numeric"
                ? (typeof unit === "string" && unit.trim() ? unit.trim() : "times")
                : "",
            userId: req.userId
        });

        await habit.save();
        res.status(201).json(serializeHabit(habit, todayStr));
    } catch (err) {
        if (err.name === "ValidationError") {
            return res.status(400).json({ message: err.message });
        }
        console.error("POST /habits error:", err.message);
        res.status(500).json({ message: "Failed to create habit" });
    }
});

// UPDATE habit details
router.put("/:id", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const {
            name,
            description,
            category,
            color,
            frequency,
            timeOfDay,
            targetType,
            targetValue,
            unit,
            today
        } = req.body || {};

        if (name !== undefined && (typeof name !== "string" || !name.trim())) {
            return res.status(400).json({ message: "Habit name cannot be empty" });
        }

        const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        if (!habit) {
            return res.status(404).json({ message: "Habit not found" });
        }

        if (name !== undefined) habit.name = name.trim();
        if (description !== undefined && typeof description === "string") habit.description = description.trim();
        if (category !== undefined && VALID_CATEGORIES.has(category)) habit.category = category;
        if (color !== undefined && typeof color === "string" && color.trim()) habit.color = color.trim();
        if (frequency !== undefined && VALID_FREQUENCIES.has(frequency)) habit.frequency = frequency;
        if (timeOfDay !== undefined && VALID_TIME_OF_DAY.has(timeOfDay)) habit.timeOfDay = timeOfDay;

        if (targetType !== undefined) {
            habit.targetType = targetType === "numeric" ? "numeric" : "boolean";
        }
        if (habit.targetType === "numeric") {
            if (targetValue !== undefined) {
                habit.targetValue = Math.max(1, Number(targetValue) || 1);
            }
            if (unit !== undefined && typeof unit === "string") {
                habit.unit = unit.trim() || "times";
            }
        } else {
            habit.targetValue = 1;
            habit.unit = "";
        }

        const todayStr = resolveTodayStr(today || req.query.today);
        const stats = computeHabitStats(habit, todayStr);
        syncHabitSummaryFields(habit, stats);

        await habit.save();

        res.json(
            serializeHabit(habit, todayStr, {
                dayOfWeekStats: computeDayOfWeekStats(habit)
            })
        );
    } catch (err) {
        if (err.name === "ValidationError") {
            return res.status(400).json({ message: err.message });
        }
        console.error("PUT /habits/:id error:", err.message);
        res.status(500).json({ message: "Failed to update habit" });
    }
});

// TOGGLE completion for today OR a past date (1-click toggle with undo & backfill support)
router.patch("/:id/toggle", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        if (!habit) {
            return res.status(404).json({ message: "Habit not found" });
        }

        const todayStr = resolveTodayStr(req.body?.today || req.query.today);
        const requestedDateStr = toDateStr(req.body?.dateStr || req.body?.date);
        const targetDateStr = requestedDateStr || todayStr;

        if (targetDateStr > todayStr) {
            return res.status(400).json({ message: "Cannot log future dates" });
        }

        const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "";
        const targetVal = habit.targetType === "numeric" ? (habit.targetValue || 1) : 1;

        const existingIndex = habit.entries.findIndex(
            (e) => (e.dateStr || toDateStr(e.date)) === targetDateStr
        );

        if (existingIndex > -1) {
            const existing = habit.entries[existingIndex];
            // If numeric habit currently has partial progress (< target), complete it instead of erasing it
            if (habit.targetType === "numeric" && !isEntryCompleted(existing, habit)) {
                existing.value = targetVal;
                existing.isFreeze = false;
                if (note) existing.note = note;
            } else {
                habit.entries.splice(existingIndex, 1);
            }
        } else {
            habit.entries.push({
                date: dateStrToLocalDate(targetDateStr),
                dateStr: targetDateStr,
                note,
                value: targetVal,
                isFreeze: false
            });
        }

        const stats = computeHabitStats(habit, todayStr);
        syncHabitSummaryFields(habit, stats);
        await habit.save();

        res.json(
            serializeHabit(habit, todayStr, {
                dayOfWeekStats: computeDayOfWeekStats(habit)
            })
        );
    } catch (err) {
        console.error("PATCH /habits/:id/toggle error:", err.message);
        res.status(500).json({ message: "Failed to toggle habit" });
    }
});

// NUMERIC STEPPER PROGRESS (Increment / Decrement / Set Value for today or a past date)
router.patch("/:id/progress", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        if (!habit) {
            return res.status(404).json({ message: "Habit not found" });
        }

        const todayStr = resolveTodayStr(req.body?.today || req.query.today);
        const requestedDateStr = toDateStr(req.body?.dateStr || req.body?.date);
        const targetDateStr = requestedDateStr || todayStr;

        if (targetDateStr > todayStr) {
            return res.status(400).json({ message: "Cannot log future dates" });
        }

        const delta = Number(req.body?.delta) || 0;
        const existingIndex = habit.entries.findIndex(
            (e) => (e.dateStr || toDateStr(e.date)) === targetDateStr
        );
        const currentValue = existingIndex > -1 ? (habit.entries[existingIndex].value || 0) : 0;

        let newValue = Math.max(0, currentValue + delta);
        if (req.body?.value !== undefined) {
            newValue = Math.max(0, Number(req.body.value) || 0);
        }

        // Fix for Mongoose subdocument mutation bug: update the live subdocument in place,
        // or push a new subdocument with newValue ALREADY set.
        if (newValue === 0) {
            if (existingIndex > -1) {
                habit.entries.splice(existingIndex, 1);
            }
        } else if (existingIndex > -1) {
            habit.entries[existingIndex].value = newValue;
            habit.entries[existingIndex].isFreeze = false;
            if (typeof req.body?.note === "string") {
                habit.entries[existingIndex].note = req.body.note.trim().slice(0, 500);
            }
        } else {
            habit.entries.push({
                date: dateStrToLocalDate(targetDateStr),
                dateStr: targetDateStr,
                note: typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "",
                value: newValue,
                isFreeze: false
            });
        }

        const stats = computeHabitStats(habit, todayStr);
        syncHabitSummaryFields(habit, stats);
        await habit.save();

        res.json(
            serializeHabit(habit, todayStr, {
                dayOfWeekStats: computeDayOfWeekStats(habit)
            })
        );
    } catch (err) {
        console.error("PATCH /habits/:id/progress error:", err.message);
        res.status(500).json({ message: "Failed to update habit progress" });
    }
});

// UPDATE OR CLEAR NOTE ON AN EXISTING CHECK-IN ENTRY
router.patch("/:id/entries/:dateStr/note", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const targetDateStr = toDateStr(req.params.dateStr);
        if (!targetDateStr) {
            return res.status(400).json({ message: "Invalid date format (expected YYYY-MM-DD)" });
        }

        const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        if (!habit) {
            return res.status(404).json({ message: "Habit not found" });
        }

        const entry = habit.entries.find(
            (e) => (e.dateStr || toDateStr(e.date)) === targetDateStr
        );
        if (!entry) {
            return res.status(404).json({ message: "No check-in found for that date" });
        }

        const nextNote = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "";
        entry.note = nextNote;

        await habit.save();

        const todayStr = resolveTodayStr(req.body?.today || req.query.today);
        res.json(
            serializeHabit(habit, todayStr, {
                dayOfWeekStats: computeDayOfWeekStats(habit)
            })
        );
    } catch (err) {
        console.error("PATCH /habits/:id/entries/:dateStr/note error:", err.message);
        res.status(500).json({ message: "Failed to update note" });
    }
});

// APPLY STREAK FREEZE FOR PREVIOUS SCHEDULED DAY
router.post("/:id/freeze", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const todayStr = resolveTodayStr(req.body?.today || req.query.today);
        const user = await getOrResetUserWithFreezes(req.userId, todayStr);
        if (!user) return res.status(404).json({ message: "User not found" });

        if (user.streakFreezesAvailable <= 0) {
            return res.status(400).json({ message: "No streak freezes remaining for this month" });
        }

        const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        if (!habit) return res.status(404).json({ message: "Habit not found" });

        const preStats = computeHabitStats(habit, todayStr);
        const targetFreezeDateStr = preStats.targetFreezeDateStr;

        const existingTarget = habit.entries.some(
            (e) => (e.dateStr || toDateStr(e.date)) === targetFreezeDateStr
        );
        if (existingTarget) {
            return res.status(400).json({ message: "Previous scheduled day is already logged" });
        }

        // Enforce server-side that there is actually a prior streak worth protecting
        if (!preStats.canFreezeYesterday) {
            return res.status(400).json({
                message: "Streak freeze can only be applied when you had an active streak on the day before"
            });
        }

        habit.entries.push({
            date: dateStrToLocalDate(targetFreezeDateStr),
            dateStr: targetFreezeDateStr,
            note: "Streak Protected",
            isFreeze: true,
            value: habit.targetValue || 1
        });

        const postStats = computeHabitStats(habit, todayStr);
        syncHabitSummaryFields(habit, postStats);

        // Save habit FIRST so if habit validation/DB fails, the user does not lose a freeze
        await habit.save();

        user.streakFreezesAvailable = Math.max(0, user.streakFreezesAvailable - 1);
        await user.save();

        res.json(
            serializeHabit(habit, todayStr, {
                streakFreezesAvailable: user.streakFreezesAvailable,
                dayOfWeekStats: computeDayOfWeekStats(habit)
            })
        );
    } catch (err) {
        console.error("POST /habits/:id/freeze error:", err.message);
        res.status(500).json({ message: "Failed to apply streak freeze" });
    }
});

// ARCHIVE OR RESTORE A HABIT
router.patch("/:id/archive", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
        if (!habit) {
            return res.status(404).json({ message: "Habit not found" });
        }

        habit.isArchived = !habit.isArchived;
        await habit.save();

        res.json({
            message: habit.isArchived ? "Habit archived successfully" : "Habit restored successfully",
            isArchived: habit.isArchived,
            id: habit._id
        });
    } catch (err) {
        console.error("PATCH /habits/:id/archive error:", err.message);
        res.status(500).json({ message: "Failed to update archive status" });
    }
});

// DELETE a habit
router.delete("/:id", async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid habit ID" });
        }

        const deleted = await Habit.findOneAndDelete({ _id: req.params.id, userId: req.userId });
        if (!deleted) {
            return res.status(404).json({ message: "Habit not found" });
        }
        res.json({ message: "Habit deleted successfully", id: req.params.id });
    } catch (err) {
        console.error("DELETE /habits/:id error:", err.message);
        res.status(500).json({ message: "Server error deleting habit" });
    }
});

export {
    computeHabitStats,
    isScheduledDay,
    getPrevScheduledDateStr,
    getLastScheduledDateOnOrBefore,
    isEntryCompleted,
    computeDayOfWeekStats
};
export default router;
