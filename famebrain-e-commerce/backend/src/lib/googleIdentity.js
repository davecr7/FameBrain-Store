const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readVerifiedGoogleIdentity(payload) {
  if (
    !payload ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    payload.email_verified !== true ||
    typeof payload.email !== "string"
  ) {
    return null;
  }

  const email = payload.email.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return null;
  }

  const name = typeof payload.name === "string" ? payload.name.trim().slice(0, 120) : "";

  return {
    googleId: payload.sub,
    email,
    fullName: name || email.slice(0, email.indexOf("@")).slice(0, 120),
  };
}
