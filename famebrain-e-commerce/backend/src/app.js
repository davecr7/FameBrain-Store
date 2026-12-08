import cors from "cors";
import express from "express";
import MongoStore from "connect-mongo";
import session from "express-session";
import helmet from "helmet";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import adminRoutes from "./routes/admin.js";
import orderRoutes from "./routes/orders.js";
import productRoutes from "./routes/products.js";
import accountRoutes from "./routes/account.js";
import MongoRateLimitStore from "./middleware/mongoRateLimitStore.js";
import { HttpError } from "./lib/validation.js";
import { getClientOrigins } from "./lib/origins.js";

export function createApp() {
  const app = express();
  const clientOrigins = new Set(getClientOrigins());
  if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Try again later." },
    store: new MongoRateLimitStore("api"),
  });

  app.disable("x-powered-by");
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "http:", "https:", "ws:", "wss:"],
      },
    },
  }));
  app.use(cors({
    origin(origin, callback) {
      if (!origin || clientOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(new HttpError(403, "Request origin is not allowed."));
      }
    },
    credentials: true,
  }));
  app.use(express.json({ limit: "50kb" }));
  app.use(session({
    name: "famebrain.sid",
    secret: process.env.SESSION_SECRET,
    store: MongoStore.create({
      client: mongoose.connection.getClient(),
      collectionName: "sessions",
      ttl: 60 * 60 * 8,
    }),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 8,
    },
  }));
  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api", apiLimiter);
  app.use("/api", productRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/account", accountRoutes);
  app.use((req, res) => res.status(404).json({ error: "Endpoint not found." }));
  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({ error: "Submitted data is invalid." });
    }
    if (error.name === "MulterError") {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      const uploadLabel = error.field === "productImage" ? "Product image" : "Profile picture";
      return res.status(status).json({
        error: status === 413
          ? `${uploadLabel} must be 2 MB or smaller.`
          : `${uploadLabel} upload was invalid.`,
      });
    }

    console.error(error);
    return res.status(500).json({ error: "An unexpected server error occurred." });
  });

  return app;
}
