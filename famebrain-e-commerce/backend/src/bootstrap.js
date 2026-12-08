import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Admin from "./models/Admin.js";
import Product from "./models/Product.js";
import SystemState from "./models/SystemState.js";
import { seedProducts } from "./data/seedProducts.js";

let initialization;

async function initializeDatabaseConnection() {
  const mongoUri = process.env.MONGODB_URI;
  const sessionSecret = process.env.SESSION_SECRET;

  if (!mongoUri) {
    throw new Error("MONGODB_URI must be configured.");
  }
  if (!sessionSecret || sessionSecret.length < 32 || sessionSecret.length > 1024) {
    throw new Error("SESSION_SECRET must contain between 32 and 1024 characters.");
  }

  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS) || 10000,
        connectTimeoutMS: Number(process.env.MONGODB_CONNECT_TIMEOUT_MS) || 10000,
      });
    }
  } catch (error) {
    if (error?.code === 8000 || error?.name === "MongoServerError") {
      throw new Error(
        "MongoDB authentication failed. Verify the Atlas Database Access username/password and that MONGODB_URI URL-encodes the password."
      );
    }
    throw new Error(`Could not connect to MongoDB: ${error?.message || "Unknown connection error"}`);
  }

  if (!(await Admin.exists({}))) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 14) {
      throw new Error(
        "On first startup, set ADMIN_EMAIL and ADMIN_PASSWORD (at least 14 characters) to create the initial admin."
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    try {
      await Admin.create({ email, passwordHash });
    } catch (error) {
      if (error?.code !== 11000 || !(await Admin.exists({}))) {
        throw error;
      }
    }
  }

  if (!(await SystemState.exists({ key: "initial-catalog-seeded" }))) {
    if (await Product.countDocuments() === 0) {
      await Product.insertMany(seedProducts);
    }
    await SystemState.updateOne(
      { key: "initial-catalog-seeded" },
      { $setOnInsert: { key: "initial-catalog-seeded" } },
      { upsert: true }
    );
  }

  const productDescriptionsKey = "seed-product-descriptions-v1";
  if (!(await SystemState.exists({ key: productDescriptionsKey }))) {
    await Product.bulkWrite(seedProducts.map(({ name, category, description }) => ({
      updateOne: {
        filter: { name, category, description: { $in: [null, ""] } },
        update: { $set: { description } },
      },
    })));
    await SystemState.updateOne(
      { key: productDescriptionsKey },
      { $setOnInsert: { key: productDescriptionsKey } },
      { upsert: true }
    );
  }
}

export function initializeDatabase() {
  if (!initialization) {
    initialization = initializeDatabaseConnection().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }

  return initialization;
}
