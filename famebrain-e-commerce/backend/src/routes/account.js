import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import multer from "multer";
import nodemailer from "nodemailer";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import Product from "../models/Product.js";
import MongoRateLimitStore from "../middleware/mongoRateLimitStore.js";
import { requireSameOrigin, requireUser } from "../middleware/adminAuth.js";
import { HttpError, readAddressInput, readCartItems } from "../lib/validation.js";
import { readVerifiedGoogleIdentity } from "../lib/googleIdentity.js";
import { serializeUser } from "../lib/serializers.js";
import { getClientOrigins, getPrimaryClientOrigin } from "../lib/origins.js";

const router = Router();
const GOOGLE_CALLBACK_PATH = "/api/account/oauth/google/callback";
const GOOGLE_OAUTH_MAX_AGE_MS = 10 * 60 * 1000;
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: new MongoRateLimitStore("account-login"),
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: new MongoRateLimitStore("account-password-reset"),
});
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new HttpError(400, "Profile pictures must be JPEG, PNG, or WebP images."));
    }
  },
});

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validatePassword(password) {
  return typeof password === "string" &&
    password.length >= 12 &&
    Buffer.byteLength(password, "utf8") <= 72;
}

function validateNameAndPhone(input) {
  const fullName = typeof input?.fullName === "string" ? input.fullName.trim() : "";
  const phone = typeof input?.phone === "string" ? input.phone.trim() : "";
  if (!fullName || fullName.length > 120 || phone.length > 40) {
    throw new HttpError(400, "Enter a name and a valid phone number.");
  }
  return { fullName, phone };
}

function validateEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function regenerateSession(req, user) {
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
  req.session.userId = user._id.toString();
  req.session.userAuthVersion = user.authVersion;
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

function getGoogleOAuthConfig() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_CALLBACK_URL) {
    return null;
  }

  let callbackUrl;
  try {
    callbackUrl = new URL(GOOGLE_CALLBACK_URL);
  } catch {
    throw new HttpError(503, "Google sign-in is not configured correctly.");
  }

  if (
    !["http:", "https:"].includes(callbackUrl.protocol) ||
    (callbackUrl.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(callbackUrl.hostname)) ||
    callbackUrl.pathname !== GOOGLE_CALLBACK_PATH ||
    callbackUrl.search ||
    callbackUrl.hash ||
    !getClientOrigins().includes(callbackUrl.origin)
  ) {
    throw new HttpError(503, "Google sign-in is not configured correctly.");
  }

  return {
    clientId: GOOGLE_CLIENT_ID,
    clientSecret: GOOGLE_CLIENT_SECRET,
    callbackUrl: callbackUrl.toString(),
    frontendOrigin: callbackUrl.origin,
  };
}

function createGoogleOAuthClient(config) {
  return new OAuth2Client(config.clientId, config.clientSecret, config.callbackUrl);
}

function getOAuthResultUrl(origin, result, detail) {
  const url = new URL("/", origin);
  if (result === "success") {
    url.searchParams.set("oauth", "google");
  } else {
    url.searchParams.set("oauthError", detail);
  }
  return url.toString();
}

function safeRequestOrigin(req) {
  try {
    const origin = new URL(req.get("referer")).origin;
    if (getClientOrigins().includes(origin)) {
      return origin;
    }
  } catch {
    return getPrimaryClientOrigin();
  }
  return getPrimaryClientOrigin();
}

function matchesSecret(expected, actual) {
  if (typeof expected !== "string" || typeof actual !== "string") {
    return false;
  }

  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(actual);
  return expectedBuffer.length === actualBuffer.length &&
    timingSafeEqual(expectedBuffer, actualBuffer);
}

async function findOrLinkGoogleUser(identity) {
  try {
    let user = await User.findOne({ googleId: identity.googleId })
      .select("+googleId +authVersion");
    if (user) {
      return user;
    }

    user = await User.findOne({ email: identity.email })
      .select("+googleId +authVersion");
    if (user) {
      if (user.googleId && user.googleId !== identity.googleId) {
        throw new HttpError(409, "This email is linked to a different Google account.");
      }
      if (!user.googleId) {
        user.googleId = identity.googleId;
        await user.save();
      }
      return user;
    }

    return await User.create({ ...identity, phone: "" });
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }

    const user = await User.findOne({ googleId: identity.googleId })
      .select("+googleId +authVersion");
    if (user) {
      return user;
    }

    throw new HttpError(409, "An account with this email already exists.");
  }
}

async function getProfile(userId) {
  const user = await User.findById(userId).select("+avatar.data");
  if (!user) {
    throw new HttpError(404, "Customer account not found.");
  }
  return serializeUser(user);
}

function detectImageType(buffer) {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return "";
}

function getMailer() {
  const { SMTP_HOST, SMTP_FROM } = process.env;
  const port = Number(process.env.SMTP_PORT);
  if (!SMTP_HOST || !SMTP_FROM || !Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD)) {
    throw new HttpError(503, "Password reset email is not configured.");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } }
      : {}),
  });
}

router.get("/session", (req, res) => {
  res.json({ authenticated: Boolean(req.session.userId) });
});

router.get("/oauth/google", async (req, res) => {
  const config = getGoogleOAuthConfig();
  if (!config) {
    return res.redirect(getOAuthResultUrl(safeRequestOrigin(req), "error", "unavailable"));
  }

  const oauthClient = createGoogleOAuthClient(config);
  const { codeVerifier, codeChallenge } = await oauthClient.generateCodeVerifierAsync();
  if (!codeChallenge) {
    throw new Error("Could not generate a Google OAuth PKCE challenge.");
  }

  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  req.session.googleOAuth = {
    state,
    nonce,
    codeVerifier,
    startedAt: Date.now(),
  };
  await saveSession(req);

  return res.redirect(oauthClient.generateAuthUrl({
    scope: ["openid", "email", "profile"],
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  }));
});

router.get("/oauth/google/callback", async (req, res) => {
  const config = getGoogleOAuthConfig();
  if (!config) {
    return res.redirect(getOAuthResultUrl(getPrimaryClientOrigin(), "error", "unavailable"));
  }

  const oauthState = req.session.googleOAuth;
  delete req.session.googleOAuth;
  const returnedState = typeof req.query.state === "string" ? req.query.state : "";
  if (
    !oauthState ||
    !matchesSecret(oauthState.state, returnedState) ||
    Date.now() - oauthState.startedAt > GOOGLE_OAUTH_MAX_AGE_MS
  ) {
    await saveSession(req);
    return res.redirect(getOAuthResultUrl(config.frontendOrigin, "error", "failed"));
  }

  if (req.query.error) {
    await saveSession(req);
    const detail = req.query.error === "access_denied" ? "cancelled" : "failed";
    return res.redirect(getOAuthResultUrl(config.frontendOrigin, "error", detail));
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  if (!code) {
    await saveSession(req);
    return res.redirect(getOAuthResultUrl(config.frontendOrigin, "error", "failed"));
  }

  try {
    const oauthClient = createGoogleOAuthClient(config);
    const { tokens } = await oauthClient.getToken({
      code,
      codeVerifier: oauthState.codeVerifier,
    });
    if (!tokens.id_token) {
      throw new Error("Google did not return an ID token.");
    }

    const ticket = await oauthClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: config.clientId,
    });
    const payload = ticket.getPayload();
    if (!matchesSecret(oauthState.nonce, payload?.nonce)) {
      throw new Error("Google ID token nonce did not match the sign-in request.");
    }

    const identity = readVerifiedGoogleIdentity(payload);
    if (!identity) {
      throw new Error("Google did not return a verified email address.");
    }

    const user = await findOrLinkGoogleUser(identity);
    await regenerateSession(req, user);
    await saveSession(req);
    return res.redirect(getOAuthResultUrl(config.frontendOrigin, "success"));
  } catch (error) {
    console.error("Google sign-in failed:", error.message);
    return res.redirect(getOAuthResultUrl(config.frontendOrigin, "error", "failed"));
  }
});

router.post("/register", requireSameOrigin, loginLimiter, async (req, res) => {
  const { fullName, phone } = validateNameAndPhone(req.body);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!validateEmail(email) || !validatePassword(password)) {
    throw new HttpError(400, "Enter a valid email and a password of at least 12 characters.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await User.create({ fullName, email, phone, passwordHash });
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, "An account with that email already exists.");
    }
    throw error;
  }

  await regenerateSession(req, user);
  res.status(201).json(await getProfile(user._id));
});

router.post("/login", requireSameOrigin, loginLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!validateEmail(email) || !password || Buffer.byteLength(password, "utf8") > 72) {
    throw new HttpError(400, "Enter a valid email and password.");
  }

  const user = await User.findOne({ email }).select("+passwordHash +authVersion");
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "Invalid email or password.");
  }

  await regenerateSession(req, user);
  res.json(await getProfile(user._id));
});

router.post("/logout", requireSameOrigin, requireUser, async (req, res) => {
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

router.post("/password-reset", requireSameOrigin, resetLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validateEmail(email)) {
    throw new HttpError(400, "Enter a valid email address.");
  }
  const mailer = getMailer();
  if (!mailer) {
    throw new HttpError(503, "Password reset email is not configured.");
  }

  const user = await User.findOne({ email }).select("+resetTokenHash +resetTokenExpires");
  if (user) {
    const token = randomBytes(32).toString("hex");
    user.resetTokenHash = createHash("sha256").update(token).digest("hex");
    user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const resetUrl = new URL("/", getPrimaryClientOrigin());
    resetUrl.searchParams.set("resetToken", token);
    try {
      await mailer.sendMail({
        from: process.env.SMTP_FROM,
        to: user.email,
        subject: "Reset your Famebrain Store password",
        text: `Use this link within one hour to reset your password: ${resetUrl.toString()}`,
      });
    } catch (error) {
      user.resetTokenHash = undefined;
      user.resetTokenExpires = undefined;
      await user.save();
      throw error;
    }
  }

  res.status(202).json({
    message: "If an account exists for that email, a password reset link has been sent.",
  });
});

router.post("/password-reset/confirm", requireSameOrigin, resetLimiter, async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  const password = req.body?.password;
  if (!/^[a-f\d]{64}$/i.test(token) || !validatePassword(password)) {
    throw new HttpError(400, "The reset link is invalid or expired, or the new password is too short.");
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.findOneAndUpdate(
    {
      resetTokenHash: tokenHash,
      resetTokenExpires: { $gt: new Date() },
    },
    {
      $set: { passwordHash },
      $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
      $inc: { authVersion: 1 },
    },
    { new: true, runValidators: true }
  ).select("+authVersion");
  if (!user) {
    throw new HttpError(400, "The reset link is invalid or expired.");
  }

  res.json({ message: "Password updated. Please sign in with your new password." });
});

router.get("/profile", requireUser, async (req, res) => {
  res.json(await getProfile(req.user._id));
});

router.patch("/profile", requireSameOrigin, requireUser, async (req, res) => {
  const { fullName, phone } = validateNameAndPhone(req.body);
  req.user.fullName = fullName;
  req.user.phone = phone;
  await req.user.save();
  res.json(await getProfile(req.user._id));
});

router.post("/addresses", requireSameOrigin, requireUser, async (req, res) => {
  const address = readAddressInput(req.body);
  if (req.user.addresses.length >= 20) {
    throw new HttpError(400, "You can save up to 20 delivery addresses.");
  }
  const makeDefault = address.isDefault || req.user.addresses.length === 0;
  if (makeDefault) {
    req.user.addresses.forEach((existing) => {
      existing.isDefault = false;
    });
  }
  req.user.addresses.push({ ...address, isDefault: makeDefault });
  await req.user.save();
  res.status(201).json(await getProfile(req.user._id));
});

router.put("/addresses/:addressId", requireSameOrigin, requireUser, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.addressId)) {
    throw new HttpError(400, "Invalid address id.");
  }
  const address = readAddressInput(req.body);
  const savedAddress = req.user.addresses.id(req.params.addressId);
  if (!savedAddress) {
    throw new HttpError(404, "Address not found.");
  }

  const wasDefault = savedAddress.isDefault;
  if (address.isDefault) {
    req.user.addresses.forEach((existing) => {
      existing.isDefault = false;
    });
  }
  savedAddress.set({ ...address, isDefault: address.isDefault || (wasDefault && !req.user.addresses.some((entry) => entry !== savedAddress && entry.isDefault)) });
  await req.user.save();
  res.json(await getProfile(req.user._id));
});

router.delete("/addresses/:addressId", requireSameOrigin, requireUser, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.addressId)) {
    throw new HttpError(400, "Invalid address id.");
  }
  const address = req.user.addresses.id(req.params.addressId);
  if (!address) {
    throw new HttpError(404, "Address not found.");
  }

  const wasDefault = address.isDefault;
  const nextDefault = wasDefault
    ? req.user.addresses.find((entry) => entry._id.toString() !== req.params.addressId)
    : null;
  address.deleteOne();
  if (nextDefault) {
    nextDefault.isDefault = true;
  }
  await req.user.save();
  res.json(await getProfile(req.user._id));
});

router.put("/cart", requireSameOrigin, requireUser, async (req, res) => {
  const items = readCartItems(req.body?.items);
  const products = items.length
    ? await Product.find({ _id: { $in: items.map((item) => item.productId) } })
    : [];
  const productsById = new Map(products.map((product) => [product._id.toString(), product]));

  if (products.length !== items.length) {
    throw new HttpError(404, "A product in your cart is no longer available.");
  }
  if (items.some((item) => productsById.get(item.productId).stockQuantity < item.quantity)) {
    throw new HttpError(409, "A cart quantity exceeds the available stock.");
  }

  req.user.cartItems = items;
  await req.user.save();
  res.status(204).end();
});

router.post("/wishlist/:productId", requireSameOrigin, requireUser, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.productId)) {
    throw new HttpError(400, "Invalid product id.");
  }
  if (!(await Product.exists({ _id: req.params.productId }))) {
    throw new HttpError(404, "Product not found.");
  }

  if (!req.user.wishlist.some((id) => id.toString() === req.params.productId)) {
    if (req.user.wishlist.length >= 500) {
      throw new HttpError(400, "Your wishlist can contain up to 500 products.");
    }
    req.user.wishlist.push(req.params.productId);
    await req.user.save();
  }
  res.json(await getProfile(req.user._id));
});

router.delete("/wishlist/:productId", requireSameOrigin, requireUser, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.productId)) {
    throw new HttpError(400, "Invalid product id.");
  }

  req.user.wishlist = req.user.wishlist.filter((id) => id.toString() !== req.params.productId);
  await req.user.save();
  res.json(await getProfile(req.user._id));
});

router.post(
  "/avatar",
  requireSameOrigin,
  requireUser,
  avatarUpload.single("avatar"),
  async (req, res) => {
    if (!req.file) {
      throw new HttpError(400, "Choose a profile picture to upload.");
    }
    const contentType = detectImageType(req.file.buffer);
    if (!contentType || contentType !== req.file.mimetype) {
      throw new HttpError(400, "The uploaded file is not a supported image.");
    }

    req.user.avatar = { contentType, data: req.file.buffer };
    await req.user.save();
    res.json(await getProfile(req.user._id));
  }
);

router.delete("/avatar", requireSameOrigin, requireUser, async (req, res) => {
  req.user.avatar = undefined;
  await req.user.save();
  res.json(await getProfile(req.user._id));
});

export default router;
