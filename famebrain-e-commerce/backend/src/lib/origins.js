const DEFAULT_CLIENT_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173";

export function getClientOrigins() {
  const origins = (process.env.CLIENT_ORIGIN || DEFAULT_CLIENT_ORIGINS)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    throw new Error("CLIENT_ORIGIN must contain at least one allowed origin.");
  }

  for (const origin of origins) {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error("CLIENT_ORIGIN must contain valid absolute origins.");
    }
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.origin !== origin) {
      throw new Error("CLIENT_ORIGIN entries must be origins without a path or trailing slash.");
    }
    if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
      throw new Error("Production CLIENT_ORIGIN entries must use HTTPS.");
    }
  }

  return origins;
}

export function getPrimaryClientOrigin() {
  return getClientOrigins()[0];
}
