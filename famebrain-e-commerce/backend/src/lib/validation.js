import mongoose from "mongoose";

export const NIGERIAN_STATES = new Set([
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Federal Capital Territory",
  "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara",
  "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
  "Sokoto", "Taraba", "Yobe", "Zamfara",
]);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function imageHasMatchingSignature(contentType, data) {
  if (contentType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (contentType === "image/png") {
    return data.length >= 8 && data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  }
  if (contentType === "image/webp") {
    return data.length >= 12 &&
      data.toString("ascii", 0, 4) === "RIFF" &&
      data.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

export function readProductInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Product details are required.");
  }

  const { name, price, category, stockQuantity, image, description, size, color, material } = input;
  const normalized = {
    name: typeof name === "string" ? name.trim() : "",
    price: Number(price),
    category: typeof category === "string" ? category.trim() : "",
    stockQuantity: Number(stockQuantity),
    image: typeof image === "string" ? image.trim() : "",
    description: typeof description === "string" ? description.trim() : "",
    size: typeof size === "string" ? size.trim() : "",
    color: typeof color === "string" ? color.trim() : "",
    material: typeof material === "string" ? material.trim() : "",
  };

  if (!normalized.name || normalized.name.length > 120) {
    throw new HttpError(400, "Product name is required and must be 120 characters or fewer.");
  }
  if (!Number.isFinite(normalized.price) || normalized.price <= 0) {
    throw new HttpError(400, "Price must be a positive number.");
  }
  if (!normalized.category || normalized.category.length > 80) {
    throw new HttpError(400, "Category is required and must be 80 characters or fewer.");
  }
  if (normalized.description.length > 2000) {
    throw new HttpError(400, "Product description must be 2000 characters or fewer.");
  }
  if (normalized.size.length > 100 || normalized.color.length > 80 || normalized.material.length > 200) {
    throw new HttpError(400, "Product size, color, or material/quality details exceed the allowed length.");
  }
  if (!normalized.size || !normalized.color || !normalized.material) {
    throw new HttpError(400, "Enter product size, color, and material/quality details. Use “Not applicable” when needed.");
  }
  if (!Number.isInteger(normalized.stockQuantity) || normalized.stockQuantity < 0) {
    throw new HttpError(400, "Stock must be a non-negative whole number.");
  }

  const imageIsLocal = normalized.image.startsWith("/images/");
  let imageIsHttps = false;
  try {
    imageIsHttps = new URL(normalized.image).protocol === "https:";
  } catch {
    imageIsHttps = false;
  }
  const dataImageMatch = normalized.image.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/
  );
  const uploadedImageData = dataImageMatch ? Buffer.from(dataImageMatch[2], "base64") : null;
  const imageIsUploaded = Boolean(uploadedImageData?.length) &&
    uploadedImageData.length <= 2 * 1024 * 1024 &&
    uploadedImageData.toString("base64") === dataImageMatch[2] &&
    imageHasMatchingSignature(dataImageMatch[1], uploadedImageData);
  const imageIsReference = (imageIsLocal || imageIsHttps) && normalized.image.length <= 500;
  if (!normalized.image || (!imageIsReference && !imageIsUploaded)) {
    throw new HttpError(400, "Image must be a local /images/ path, an HTTPS URL, or an uploaded JPEG, PNG, or WebP under 2 MB.");
  }

  return normalized;
}

export function validatePassword(password) {
  return typeof password === "string" &&
    password.length >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72;
}

export function readCustomerInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Delivery details are required.");
  }

  const fields = ["fullName", "email", "phone", "address", "city", "state"];
  const customer = Object.fromEntries(
    fields.map((field) => [field, typeof input[field] === "string" ? input[field].trim() : ""])
  );
  customer.paymentMethod = "Cash on delivery";

  if (fields.some((field) => !customer[field]) ||
      customer.fullName.length > 120 ||
      customer.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) ||
      customer.phone.length > 40 ||
      customer.address.length > 500 ||
      customer.city.length > 100 ||
      customer.state.length > 80 ||
      !NIGERIAN_STATES.has(customer.state)) {
    throw new HttpError(400, "Enter valid, complete delivery details.");
  }

  return customer;
}

export function readOrderItems(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > 50) {
    throw new HttpError(400, "Order must include between 1 and 50 different products.");
  }

  const seen = new Set();
  return input.map((item) => {
    if (!item || !mongoose.isValidObjectId(item.productId)) {
      throw new HttpError(400, "Order contains an invalid product.");
    }

    const productId = String(item.productId);
    if (seen.has(productId)) {
      throw new HttpError(400, "Each product may only appear once in the order.");
    }
    seen.add(productId);

    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw new HttpError(400, "Product quantity must be between 1 and 100.");
    }

    return { productId, quantity: item.quantity };
  });
}

export function readCartItems(input) {
  if (!Array.isArray(input) || input.length > 50) {
    throw new HttpError(400, "Cart must contain no more than 50 different products.");
  }

  const seen = new Set();
  return input.map((item) => {
    if (!item || !mongoose.isValidObjectId(item.productId)) {
      throw new HttpError(400, "Cart contains an invalid product.");
    }

    const productId = String(item.productId);
    if (seen.has(productId)) {
      throw new HttpError(400, "Each product may only appear once in the cart.");
    }
    seen.add(productId);

    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw new HttpError(400, "Cart quantity must be between 1 and 100.");
    }

    return { productId, quantity: item.quantity };
  });
}

export function readAddressInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new HttpError(400, "Address details are required.");
  }

  const address = {
    label: typeof input.label === "string" ? input.label.trim() : "",
    address: typeof input.address === "string" ? input.address.trim() : "",
    city: typeof input.city === "string" ? input.city.trim() : "",
    state: typeof input.state === "string" ? input.state : "",
    postalCode: typeof input.postalCode === "string" ? input.postalCode.trim() : "",
    isDefault: input.isDefault === true,
  };

  if (
    !address.label ||
    address.label.length > 40 ||
    !address.address ||
    address.address.length > 300 ||
    !address.city ||
    address.city.length > 100 ||
    !NIGERIAN_STATES.has(address.state) ||
    address.postalCode.length > 20
  ) {
    throw new HttpError(400, "Enter a valid address, city, and Nigerian state.");
  }

  return address;
}
