import { describe, expect, it } from "vitest";
import {
  readCustomerInput,
  readOrderItems,
  readProductInput,
  validatePassword,
} from "./validation.js";

describe("customer and product input", () => {
  it("normalizes valid delivery details and assigns the supported payment method", () => {
    const customer = readCustomerInput({
      fullName: "  Ada Example ",
      email: "ada@example.com",
      phone: "08000000000",
      address: "1 Market Road",
      city: "Lagos",
      state: "Lagos",
    });

    expect(customer.fullName).toBe("Ada Example");
    expect(customer.paymentMethod).toBe("Cash on delivery");
  });

  it("rejects unsupported delivery states", () => {
    expect(() => readCustomerInput({
      fullName: "Ada Example",
      email: "ada@example.com",
      phone: "08000000000",
      address: "1 Market Road",
      city: "Lagos",
      state: "Outside Nigeria",
    })).toThrow("Enter valid, complete delivery details.");
  });

  it("accepts local product images and rejects insecure remote URLs", () => {
    const product = {
      name: "Leather bag",
      price: 25000,
      category: "Accessories",
      description: "A durable leather bag for everyday use.",
      size: "One size",
      color: "Brown",
      material: "Full-grain leather",
      stockQuantity: 3,
      image: "/images/products/leather-bag.png",
    };

    expect(readProductInput(product)).toMatchObject({
      image: product.image,
      description: product.description,
      size: product.size,
      color: product.color,
      material: product.material,
    });
    expect(() => readProductInput({ ...product, image: "http://example.com/image.png" }))
      .toThrow("Image must be a local /images/ path");
  });

  it("rejects oversized product specifications", () => {
    const product = {
      name: "Leather bag",
      price: 25000,
      category: "Accessories",
      color: "Brown",
      material: "Full-grain leather",
      stockQuantity: 3,
      image: "/images/products/leather-bag.png",
      size: "x".repeat(101),
    };

    expect(() => readProductInput(product))
      .toThrow("Product size, color, or material/quality details exceed the allowed length.");
  });

  it("requires size, color, and material or quality details", () => {
    expect(() => readProductInput({
      name: "Leather bag",
      price: 25000,
      category: "Accessories",
      stockQuantity: 3,
      image: "/images/products/leather-bag.png",
    })).toThrow("Enter product size, color, and material/quality details.");
  });

  it("accepts supported uploaded product image data and rejects oversized or unsupported images", () => {
    const product = {
      name: "Leather bag",
      price: 25000,
      category: "Accessories",
      size: "One size",
      color: "Brown",
      material: "Full-grain leather",
      stockQuantity: 3,
      image: "data:image/png;base64,iVBORw0KGgo=",
    };

    expect(readProductInput(product).image).toBe(product.image);
    expect(() => readProductInput({ ...product, image: "data:image/svg+xml;base64,aGVsbG8=" }))
      .toThrow("Image must be a local /images/ path");
    expect(() => readProductInput({ ...product, image: "data:image/png;base64,a" }))
      .toThrow("Image must be a local /images/ path");
    expect(() => readProductInput({ ...product, image: "data:image/png;base64,aGVsbG8=" }))
      .toThrow("Image must be a local /images/ path");
    expect(() => readProductInput({ ...product, image: "data:image/jpeg;base64,iVBORw0KGgo=" }))
      .toThrow("Image must be a local /images/ path");
    const oversizedImage = `data:image/png;base64,${Buffer.alloc(2 * 1024 * 1024 + 1).toString("base64")}`;
    expect(() => readProductInput({ ...product, image: oversizedImage }))
      .toThrow("Image must be a local /images/ path");
  });

  it("accepts uploaded JPEG and WebP data only when their signatures match", () => {
    const product = {
      name: "Leather bag",
      price: 25000,
      category: "Accessories",
      size: "One size",
      color: "Brown",
      material: "Full-grain leather",
      stockQuantity: 3,
    };
    const uploads = [
      ["image/jpeg", Buffer.from("ffd8ff", "hex")],
      ["image/webp", Buffer.from("524946460000000057454250", "hex")],
    ];

    for (const [contentType, data] of uploads) {
      const image = `data:${contentType};base64,${data.toString("base64")}`;
      expect(readProductInput({ ...product, image }).image).toBe(image);
    }
  });
});

describe("password validation", () => {
  it("accepts passwords from 8 to 72 UTF-8 bytes", () => {
    expect(validatePassword("12345678")).toBe(true);
    expect(validatePassword("1234567")).toBe(false);
    expect(validatePassword("é".repeat(37))).toBe(false);
  });
});

describe("order item validation", () => {
  it("accepts a valid order item", () => {
    expect(readOrderItems([
      { productId: "64c13ab08edf48a008793cac", quantity: 2 },
    ])).toEqual([
      { productId: "64c13ab08edf48a008793cac", quantity: 2 },
    ]);
  });

  it("rejects duplicate products and quantities outside the allowed range", () => {
    const productId = "64c13ab08edf48a008793cac";
    expect(() => readOrderItems([
      { productId, quantity: 1 },
      { productId, quantity: 1 },
    ])).toThrow("Each product may only appear once in the order.");
    expect(() => readOrderItems([{ productId, quantity: 101 }]))
      .toThrow("Product quantity must be between 1 and 100.");
  });
});
