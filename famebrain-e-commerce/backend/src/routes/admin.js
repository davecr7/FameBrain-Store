import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import Admin from "../models/Admin.js";
import MongoRateLimitStore from "../middleware/mongoRateLimitStore.js";
import { requireAdmin, requireSameOrigin } from "../middleware/adminAuth.js";
import { HttpError } from "../lib/validation.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again later." },
  store: new MongoRateLimitStore("admin-login"),
});

router.get("/session", (req, res) => {
  res.json({ authenticated: Boolean(req.session.adminId) });
});

router.post("/login", requireSameOrigin, loginLimiter, async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password || email.length > 254 || password.length > 200) {
    throw new HttpError(400, "Enter your admin email and password.");
  }

  const admin = await Admin.findOne({ email });
  if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
    throw new HttpError(401, "Invalid email or password.");
  }

  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
  req.session.adminId = admin._id.toString();
  res.json({ authenticated: true });
});

router.post("/logout", requireSameOrigin, requireAdmin, async (req, res) => {
  await new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
  res.clearCookie("famebrain.sid", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  res.status(204).end();
});

export default router;
