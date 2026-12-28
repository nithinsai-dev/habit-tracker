import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import habitRoutes from "./routes/habit.js";
import authRoutes from "./routes/authRoutes.js";

dotenv.config();

const app = express();
app.use(express.json({ limit: "100kb" }));

// Restrict cross-origin access to explicit allowed origins while always permitting same-origin requests
const configuredOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
    : ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173", "http://localhost:3000"];

app.use((req, res, next) => {
    const requestHost = req.headers.host;
    const sameOriginHttps = requestHost ? `https://${requestHost}` : null;
    const sameOriginHttp = requestHost ? `http://${requestHost}` : null;

    return cors({
        origin: (origin, callback) => {
            if (
                !origin ||
                configuredOrigins.includes(origin) ||
                origin === sameOriginHttps ||
                origin === sameOriginHttp
            ) {
                return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
        }
    })(req, res, next);
});

// Cache the Mongoose connection across serverless invocations so we reuse sockets instead of exhausting MongoDB limits
let cachedConnectionPromise = null;

const getMongoUrl = () =>
    process.env.MONGO_URL ||
    process.env.MONGODB_URI ||
    (process.env.VERCEL ? "" : "mongodb://localhost:27017/habittracker");

const connectToDatabase = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const mongoUrl = getMongoUrl();
    if (!mongoUrl) {
        throw new Error("Database connection string (MONGO_URL or MONGODB_URI) is not configured");
    }

    if (!cachedConnectionPromise) {
        cachedConnectionPromise = mongoose
            .connect(mongoUrl, { bufferCommands: false })
            .then((conn) => {
                console.log("Connected to MongoDB successfully");
                return conn;
            })
            .catch((err) => {
                cachedConnectionPromise = null;
                throw err;
            });
    }

    return cachedConnectionPromise;
};

const ensureDbConnection = async (req, res, next) => {
    try {
        await connectToDatabase();
        return next();
    } catch (err) {
        console.error("MongoDB connection error:", err.message);
        return res.status(503).json({
            message: "Database is temporarily unavailable. Please check MONGO_URL configuration."
        });
    }
};

app.get("/api/health", async (req, res) => {
    let dbStatus = "disconnected";
    try {
        if (getMongoUrl()) {
            await connectToDatabase();
            dbStatus = mongoose.connection.readyState === 1 ? "connected" : "disconnected";
        } else {
            dbStatus = "unconfigured";
        }
    } catch {
        dbStatus = "error";
    }
    res.json({ status: "ok", db: dbStatus, timestamp: new Date().toISOString() });
});

app.use("/api/habits", ensureDbConnection, habitRoutes);
app.use("/api/auth", ensureDbConnection, authRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
    console.error("Unhandled error:", err.stack || err.message);
    if (err.message === "Not allowed by CORS") {
        return res.status(403).json({ message: "Origin not allowed" });
    }
    res.status(err.status || 500).json({
        message: err.message || "Internal server error"
    });
});

// Start listening only when running as a local standalone server (Vercel imports the exported app directly)
if (!process.env.VERCEL) {
    const port = process.env.PORT || 3000;
    connectToDatabase().catch((err) => {
        console.error("MongoDB connection error:", err.message);
    });
    app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
    });
}

export default app;
