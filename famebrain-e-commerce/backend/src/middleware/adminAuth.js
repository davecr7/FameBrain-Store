import User from "../models/User.js";
import { getClientOrigins } from "../lib/origins.js";

export function requireAdmin(req, res, next) {
  if (!req.session.adminId) {
    return res.status(401).json({ error: "Admin login required." });
  }

  return next();
}

export async function requireUser(req, res, next) {
  if (!req.session.userId || !Number.isInteger(req.session.userAuthVersion)) {
    return res.status(401).json({ error: "Customer login required." });
  }

  const user = await User.findById(req.session.userId).select("+authVersion");
  if (!user || user.authVersion !== req.session.userAuthVersion) {
    return res.status(401).json({ error: "Customer session is no longer valid. Please sign in again." });
  }

  req.user = user;
  return next();
}

export function requireSameOrigin(req, res, next) {
  const origin = req.get("origin");

  if (!getClientOrigins().includes(origin)) {
    return res.status(403).json({ error: "Request origin is not allowed." });
  }

  return next();
}
