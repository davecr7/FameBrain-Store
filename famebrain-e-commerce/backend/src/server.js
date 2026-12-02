import bcrypt from "bcryptjs";
import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import Admin from "./models/Admin.js";
import Product from "./models/Product.js";
import SystemState from "./models/SystemState.js";
import { seedProducts } from "./data/seedProducts.js";

const mongoUri = process.env.MONGODB_URI;
const sessionSecret = process.env.SESSION_SECRET;

if (!mongoUri) {
  throw new Error("MONGODB_URI must be configured.");
}
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET must contain at least 32 characters.");
}

await mongoose.connect(mongoUri);

if (!(await Admin.exists({}))) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 14) {
    throw new Error(
      "On first startup, set ADMIN_EMAIL and ADMIN_PASSWORD (at least 14 characters) to create the initial admin."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await Admin.create({ email, passwordHash });
}

if (!(await SystemState.exists({ key: "initial-catalog-seeded" }))) {
  if (await Product.countDocuments() === 0) {
    await Product.insertMany(seedProducts);
  }
  await SystemState.create({ key: "initial-catalog-seeded" });
}

const port = Number(process.env.PORT) || 3001;
const app = createApp();
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}
app.listen(port, () => {
  console.log(`Famebrain Store API listening on port ${port}.`);
});
