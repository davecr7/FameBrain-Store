import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    size: { type: String, trim: true, maxlength: 100, default: "" },
    color: { type: String, trim: true, maxlength: 80, default: "" },
    material: { type: String, trim: true, maxlength: 200, default: "" },
    stockQuantity: { type: Number, required: true, min: 0, validate: Number.isInteger },
    image: { type: String, required: true, trim: true, maxlength: 2800000 },
  },
  { timestamps: true }
);

export default mongoose.model("Product", productSchema);
