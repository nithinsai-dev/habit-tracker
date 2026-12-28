import jwt from "jsonwebtoken";

// Single source of truth for the JWT signing/verification secret so login and authMiddleware never diverge
export const getJwtSecret = () => {
    if (!process.env.JWT_SECRET && process.env.NODE_ENV === "production") {
        throw new Error("JWT_SECRET environment variable must be set in production");
    }
    return process.env.JWT_SECRET || "default_jwt_secret";
};

const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, getJwtSecret());
        req.userId = decoded.userId;
        next();
    } catch {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
};

export default authMiddleware;
