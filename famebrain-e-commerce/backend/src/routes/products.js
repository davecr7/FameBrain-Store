import { Router } from "express";
import Product from "../models/Product.js";
import { requireAdmin, requireSameOrigin } from "../middleware/adminAuth.js";
import { HttpError, readProductInput } from "../lib/validation.js";
import { serializeProduct } from "../lib/serializers.js";

const router = Router();

router.get("/products", async (req, res) => {
  const products = await Product.find().sort({ createdAt: 1 });
  res.json(products.map(serializeProduct));
});

router.post("/admin/products", requireSameOrigin, requireAdmin, async (req, res) => {
  const product = await Product.create(readProductInput(req.body));
  res.status(201).json(serializeProduct(product));
});

router.put("/admin/products/:id", requireSameOrigin, requireAdmin, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    throw new HttpError(400, "Invalid product id.");
  }

  const product = await Product.findByIdAndUpdate(
    req.params.id,
    readProductInput(req.body),
    { new: true, runValidators: true }
  );
  if (!product) {
    throw new HttpError(404, "Product not found.");
  }

  res.json(serializeProduct(product));
});

router.delete("/admin/products/:id", requireSameOrigin, requireAdmin, async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    throw new HttpError(400, "Invalid product id.");
  }

  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) {
    throw new HttpError(404, "Product not found.");
  }

  res.status(204).end();
});

export default router;
