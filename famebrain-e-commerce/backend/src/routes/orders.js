import { randomUUID } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import rateLimit from "express-rate-limit";
import MongoRateLimitStore from "../middleware/mongoRateLimitStore.js";
import { requireAdmin, requireSameOrigin } from "../middleware/adminAuth.js";
import { HttpError, readCustomerInput, readOrderItems } from "../lib/validation.js";
import { serializeOrder } from "../lib/serializers.js";

const router = Router();
const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many checkout attempts. Try again later." },
  store: new MongoRateLimitStore("checkout"),
});

router.post("/", requireSameOrigin, orderLimiter, async (req, res) => {
  const customer = readCustomerInput(req.body?.customer);
  const requestedItems = readOrderItems(req.body?.items);
  const session = await mongoose.startSession();
  const reference = `FB-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
  let savedOrder;

  try {
    await session.withTransaction(async () => {
      const orderItems = [];
      let total = 0;

      for (const requestedItem of requestedItems) {
        const product = await Product.findOneAndUpdate(
          {
            _id: requestedItem.productId,
            stockQuantity: { $gte: requestedItem.quantity },
          },
          { $inc: { stockQuantity: -requestedItem.quantity } },
          { new: true, session }
        );

        if (!product) {
          throw new HttpError(409, "A product is unavailable or has insufficient stock.");
        }

        orderItems.push({
          productId: product._id,
          name: product.name,
          price: product.price,
          quantity: requestedItem.quantity,
        });
        total += product.price * requestedItem.quantity;
      }

      [savedOrder] = await Order.create(
        [{ reference, customer, items: orderItems, total }],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  res.status(201).json(serializeOrder(savedOrder));
});

router.get("/admin", requireAdmin, async (req, res) => {
  const orders = await Order.find().sort({ placedAt: -1 });
  res.json(orders.map(serializeOrder));
});

export default router;
