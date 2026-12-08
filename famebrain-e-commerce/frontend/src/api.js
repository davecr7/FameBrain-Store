async function request(path, options = {}) {
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  const payload = response.status === 204
    ? null
    : response.headers.get("content-type")?.includes("application/json")
      ? await response.json()
      : null;

  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status}).`);
  }

  return payload;
}

export function getProducts() {
  return request("/products");
}

export function placeOrder(customer, items) {
  return request("/orders", {
    method: "POST",
    body: JSON.stringify({ customer, items }),
  });
}

export function getAdminSession() {
  return request("/admin/session");
}

export function loginAdmin(email, password) {
  return request("/admin/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logoutAdmin() {
  return request("/admin/logout", { method: "POST" });
}

export function getAdminOrders() {
  return request("/orders/admin");
}

function productRequestBody(product, imageFile) {
  const details = { ...product };
  if (typeof details.image === "string" && details.image.startsWith("data:image/")) {
    delete details.image;
  }
  if (!imageFile) {
    return JSON.stringify(details);
  }

  const body = new FormData();
  Object.entries(details).forEach(([key, value]) => body.append(key, String(value)));
  body.append("productImage", imageFile);
  return body;
}

export function createProduct(product, imageFile) {
  return request("/admin/products", {
    method: "POST",
    body: productRequestBody(product, imageFile),
  });
}

export function updateProduct(productId, product, imageFile) {
  return request(`/admin/products/${encodeURIComponent(productId)}`, {
    method: "PUT",
    body: productRequestBody(product, imageFile),
  });
}

export function deleteProduct(productId) {
  return request(`/admin/products/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  });
}

export function getAccountSession() {
  return request("/account/session");
}

export function getAccountProfile() {
  return request("/account/profile");
}

export function createAccount(details) {
  return request("/account/register", {
    method: "POST",
    body: JSON.stringify(details),
  });
}

export function loginAccount(email, password) {
  return request("/account/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function logoutAccount() {
  return request("/account/logout", { method: "POST" });
}

export function requestPasswordReset(email) {
  return request("/account/password-reset", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(token, password) {
  return request("/account/password-reset/confirm", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export function updateAccountProfile(details) {
  return request("/account/profile", {
    method: "PATCH",
    body: JSON.stringify(details),
  });
}

export function addDeliveryAddress(address) {
  return request("/account/addresses", {
    method: "POST",
    body: JSON.stringify(address),
  });
}

export function updateDeliveryAddress(addressId, address) {
  return request(`/account/addresses/${encodeURIComponent(addressId)}`, {
    method: "PUT",
    body: JSON.stringify(address),
  });
}

export function deleteDeliveryAddress(addressId) {
  return request(`/account/addresses/${encodeURIComponent(addressId)}`, {
    method: "DELETE",
  });
}

export function saveAccountCart(items) {
  return request("/account/cart", {
    method: "PUT",
    body: JSON.stringify({ items }),
  });
}

export function addWishlistItem(productId) {
  return request(`/account/wishlist/${encodeURIComponent(productId)}`, { method: "POST" });
}

export function removeWishlistItem(productId) {
  return request(`/account/wishlist/${encodeURIComponent(productId)}`, { method: "DELETE" });
}

export function uploadAccountAvatar(file) {
  const body = new FormData();
  body.append("avatar", file);
  return request("/account/avatar", { method: "POST", body });
}

export function deleteAccountAvatar() {
  return request("/account/avatar", { method: "DELETE" });
}
