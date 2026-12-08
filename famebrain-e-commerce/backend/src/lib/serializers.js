import Product from "../models/Product.js";

export function serializeProduct(product) {
  const value = typeof product.toObject === "function" ? product.toObject() : product;
  return {
    id: value._id.toString(),
    name: value.name,
    price: value.price,
    category: value.category,
    description: value.description || "",
    size: value.size || "",
    color: value.color || "",
    material: value.material || "",
    stockQuantity: value.stockQuantity,
    image: value.image,
  };
}

export function serializeOrder(order) {
  return {
    id: order._id.toString(),
    reference: order.reference,
    customer: order.customer,
    items: order.items.map((item) => ({
      id: item.productId.toString(),
      name: item.name,
      price: item.price,
      quantity: item.quantity,
    })),
    total: order.total,
    status: order.status,
    placedAt: order.placedAt,
  };
}

export async function serializeUser(user) {
  const productIds = [
    ...user.cartItems.map((item) => item.productId),
    ...user.wishlist,
  ];
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } })
    : [];
  const productsById = new Map(products.map((product) => [product._id.toString(), serializeProduct(product)]));
  const avatarData = user.avatar?.data;

  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatarUrl: avatarData
      ? `data:${user.avatar.contentType};base64,${avatarData.toString("base64")}`
      : "",
    addresses: user.addresses.map((address) => ({
      id: address._id.toString(),
      label: address.label,
      address: address.address,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      isDefault: address.isDefault,
    })),
    cartItems: user.cartItems.flatMap((item) => {
      const product = productsById.get(item.productId.toString());
      return product ? [{ product, quantity: item.quantity }] : [];
    }),
    wishlist: user.wishlist.flatMap((productId) => {
      const product = productsById.get(productId.toString());
      return product ? [product] : [];
    }),
  };
}
