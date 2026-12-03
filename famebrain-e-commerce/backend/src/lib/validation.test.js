import { describe, expect, it } from "vitest";
import {
  readCustomerInput,
  readOrderItems,
  readProductInput,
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
      stockQuantity: 3,
      image: "/images/products/leather-bag.png",
    };

    expect(readProductInput(product).image).toBe(product.image);
    expect(() => readProductInput({ ...product, image: "http://example.com/image.png" }))
      .toThrow("Image must be a local /images/ path or an HTTPS URL.");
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
