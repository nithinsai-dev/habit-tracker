import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import authMiddleware, { getJwtSecret } from "../middleware/authMiddleware.js";

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Lightweight in-memory rate limiter for auth routes (20 attempts per 15 minutes per IP)
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 20;
const rateLimitStore = new Map();

const authRateLimiter = (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const record = rateLimitStore.get(ip);

    if (!record || now > record.resetAt) {
        rateLimitStore.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
        return next();
    }

    record.count += 1;
    if (record.count > AUTH_MAX_ATTEMPTS) {
        return res.status(429).json({
            message: "Too many authentication attempts. Please try again in a few minutes."
        });
    }

    return next();
};

// REGISTER
router.post("/register", authRateLimiter, async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== "string" || email.trim().length > 254 || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({ message: "Please provide a valid email address" });
        }

        if (typeof password !== "string" || password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters long" });
        }

        if (password.length > 128) {
            return res.status(400).json({ message: "Password cannot exceed 128 characters" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(400).json({ message: "Email is already registered" });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await User.create({ email: normalizedEmail, password: passwordHash });

        const token = jwt.sign(
            { userId: user._id },
            getJwtSecret(),
            { expiresIn: "7d" }
        );

        res.status(201).json({
            message: "Account created successfully",
            token,
            email: user.email,
            id: user._id
        });
    } catch (err) {
        console.error("Register error:", err.message);
        res.status(500).json({ message: "An error occurred during registration" });
    }
});

// LOGIN
router.post("/login", authRateLimiter, async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        if (email.trim().length > 254 || password.length > 128) {
            return res.status(400).json({ message: "Invalid email or password" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(400).json({ message: "Invalid email or password" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid email or password" });
        }

        const token = jwt.sign(
            { userId: user._id },
            getJwtSecret(),
            { expiresIn: "7d" }
        );

        res.json({
            token,
            email: user.email,
            id: user._id
        });
    } catch (err) {
        console.error("Login error:", err.message);
        res.status(500).json({ message: "An error occurred during login" });
    }
});

// GET CURRENT USER
router.get("/me", authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.userId).select("-password");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        res.json({ email: user.email, id: user._id });
    } catch (err) {
        console.error("Get /me error:", err.message);
        res.status(500).json({ message: "Failed to fetch user profile" });
    }
});

export default router;
