import { describe, expect, it } from "vitest";
import { readVerifiedGoogleIdentity } from "./googleIdentity.js";

describe("Google identity claims", () => {
  it("normalizes a verified Google email and profile name", () => {
    expect(readVerifiedGoogleIdentity({
      sub: "google-account-id",
      email: "  Shopper@Example.com ",
      email_verified: true,
      name: "  Ada Example  ",
    })).toEqual({
      googleId: "google-account-id",
      email: "shopper@example.com",
      fullName: "Ada Example",
    });
  });

  it("rejects unverified or incomplete identity claims", () => {
    expect(readVerifiedGoogleIdentity({
      sub: "google-account-id",
      email: "shopper@example.com",
      email_verified: false,
      name: "Ada Example",
    })).toBeNull();
    expect(readVerifiedGoogleIdentity({
      sub: "google-account-id",
      email: "not-an-email",
      email_verified: true,
    })).toBeNull();
  });
});
