import { Router } from "express";
import multer from "multer";
import Product from "../models/Product.js";
import { requireAdmin, requireSameOrigin } from "../middleware/adminAuth.js";
import { HttpError, readProductInput } from "../lib/validation.js";
import { serializeProduct } from "../lib/serializers.js";

const router = Router();
const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 6 },
  fileFilter(req, file, callback) {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new HttpError(400, "Product images must be JPEG, PNG, or WebP files."));
    }
  },
});

function getProductInput(body, file, existingImage = "") {
  return readProductInput({
    ...body,
    image: file
      ? `data:${file.mimetype};base64,${file.buffer.toString("base64")}`
      : body.image || existingImage,
  });
}

router.get("/products", async (req, res) => {
  const products = await Product.find().sort({ createdAt: 1 });
  res.json(products.map(serializeProduct));
});

router.post(
  "/admin/products",
  requireSameOrigin,
  requireAdmin,
  productImageUpload.single("productImage"),
  async (req, res) => {
    const product = await Product.create(getProductInput(req.body, req.file));
    res.status(201).json(serializeProduct(product));
  }
);

router.put(
  "/admin/products/:id",
  requireSameOrigin,
  requireAdmin,
  productImageUpload.single("productImage"),
  async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
      throw new HttpError(400, "Invalid product id.");
    }

    const existing = await Product.findById(req.params.id);
    if (!existing) {
      throw new HttpError(404, "Product not found.");
    }
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      getProductInput(req.body, req.file, existing.image),
      { new: true, runValidators: true }
    );
    res.json(serializeProduct(product));
  }
);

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
