import mongoose from "mongoose";

const habitSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    completed: { type: Boolean, default: false },
    streak: { type: Number, default: 0 },
    bestStreak: { type: Number, default: 0 },
    lastCompletedDate: { type: Date, default: null },
    entries: [
        {
            date: { type: Date, required: true },
            dateStr: { type: String }, // 'YYYY-MM-DD' formatted for timezone-stable comparison
            note: { type: String, default: '', maxlength: 500 },
            value: { type: Number, default: 1 },
            isFreeze: { type: Boolean, default: false }
        }
    ],
    targetType: {
        type: String,
        enum: ['boolean', 'numeric'],
        default: 'boolean'
    },
    targetValue: {
        type: Number,
        default: 1,
        min: 1
    },
    unit: {
        type: String,
        default: 'times',
        trim: true,
        maxlength: 30
    },
    category: {
        type: String,
        enum: ['Career', 'Health', 'Fitness', 'Finance', 'Learning', 'General'],
        default: 'General'
    },
    color: {
        type: String,
        default: '#3ECF8E',
        maxlength: 20
    },
    frequency: {
        type: String,
        enum: ['daily', 'weekdays', 'weekends'],
        default: 'daily'
    },
    timeOfDay: {
        type: String,
        enum: ['morning', 'afternoon', 'evening', 'anytime'],
        default: 'anytime'
    },
    isArchived: {
        type: Boolean,
        default: false,
        index: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    }
}, { timestamps: true });

export default mongoose.model("Habit", habitSchema);
