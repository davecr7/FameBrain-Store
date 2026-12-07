import { useState } from "react";
import {
  addDeliveryAddress,
  confirmPasswordReset,
  createAccount,
  deleteAccountAvatar,
  deleteDeliveryAddress,
  loginAccount,
  logoutAccount,
  requestPasswordReset,
  updateAccountProfile,
  updateDeliveryAddress,
  uploadAccountAvatar,
} from "../api";
import nigerianStates from "../data/nigerianStates";

const EMPTY_ADDRESS = {
  label: "",
  address: "",
  city: "",
  state: "",
  postalCode: "",
  isDefault: false,
};

function AccountPage({
  account,
  accountLoaded,
  cartItems,
  error: accountError,
  onAccountChange,
  onAuthenticated,
  onManageCart,
  onRemoveWishlist,
  resetToken,
}) {
  const [activeResetToken, setActiveResetToken] = useState(resetToken);
  const [mode, setMode] = useState(resetToken ? "reset" : "login");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [editingAddressId, setEditingAddressId] = useState("");

  function showError(requestError) {
    setError(requestError.message);
    setMessage("");
  }

  async function handleAccessSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(formData.entries());
    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (mode === "register") {
        if (values.password !== values.confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const profile = await createAccount({
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          password: values.password,
        });
        onAuthenticated(profile);
        setMessage("Your account is ready.");
      } else {
        const profile = await loginAccount(values.email, values.password);
        onAuthenticated(profile);
        setMessage("You are signed in.");
      }
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetRequest(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData(event.currentTarget);
      const result = await requestPasswordReset(formData.get("email"));
      setMessage(result.message);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = formData.get("password");
    setError("");
    setMessage("");
    if (password !== formData.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const result = await confirmPasswordReset(activeResetToken, password);
      onAccountChange(null);
      window.history.replaceState({}, "", window.location.pathname);
      setActiveResetToken("");
      setMode("login");
      setMessage(result.message);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setError("");
    try {
      await logoutAccount();
      onAccountChange(null);
      setMessage("You are signed out.");
      setMode("login");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const profile = await updateAccountProfile({
        fullName: formData.get("fullName"),
        phone: formData.get("phone"),
      });
      onAccountChange(profile);
      setMessage("Profile updated.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddressSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const address = {
      label: formData.get("label"),
      address: formData.get("address"),
      city: formData.get("city"),
      state: formData.get("state"),
      postalCode: formData.get("postalCode"),
      isDefault: formData.get("isDefault") === "on",
    };
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const profile = editingAddressId
        ? await updateDeliveryAddress(editingAddressId, address)
        : await addDeliveryAddress(address);
      onAccountChange(profile);
      setAddressForm(EMPTY_ADDRESS);
      setEditingAddressId("");
      setMessage("Delivery address saved.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  function beginAddressEdit(address) {
    setEditingAddressId(address.id);
    setAddressForm({
      label: address.label,
      address: address.address,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode || "",
      isDefault: address.isDefault,
    });
  }

  async function handleAddressDelete(address) {
    if (!window.confirm(`Delete the ${address.label} delivery address?`)) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const profile = await deleteDeliveryAddress(address.id);
      onAccountChange(profile);
      if (editingAddressId === address.id) {
        setEditingAddressId("");
        setAddressForm(EMPTY_ADDRESS);
      }
      setMessage("Delivery address deleted.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatarChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, or WebP image up to 2 MB.");
      setMessage("");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const profile = await uploadAccountAvatar(file);
      onAccountChange(profile);
      setMessage("Profile picture updated.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatarDelete() {
    setBusy(true);
    setError("");
    try {
      const profile = await deleteAccountAvatar();
      onAccountChange(profile);
      setMessage("Profile picture removed.");
    } catch (requestError) {
      showError(requestError);
    } finally {
      setBusy(false);
    }
  }

  if (activeResetToken) {
    return (
      <main className="store-page account-page">
        <h1>Reset your password</h1>
        <form className="checkout-form account-form" onSubmit={handlePasswordReset}>
          <label>
            New password
            <input name="password" type="password" minLength="12" maxLength="72" autoComplete="new-password" required />
          </label>
          <label>
            Confirm new password
            <input name="confirmPassword" type="password" minLength="12" maxLength="72" autoComplete="new-password" required />
          </label>
          {(error || accountError) && <p className="form-error" role="alert">{error || accountError}</p>}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </main>
    );
  }

  if (!accountLoaded) {
    return <main className="store-page"><p role="status">Loading your account…</p></main>;
  }

  if (!account) {
    return (
      <main className="store-page account-page">
        <h1>{mode === "register" ? "Create your account" : mode === "forgot" ? "Reset password" : "Customer login"}</h1>
        {(error || accountError) && <p className="form-error" role="alert">{error || accountError}</p>}
        {message && <p className="form-success" role="status">{message}</p>}

        {mode === "forgot" ? (
          <form className="checkout-form account-form" onSubmit={handleResetRequest}>
            <p>Enter your account email. If it is registered, we will email you a reset link.</p>
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
            <button className="text-button" type="button" onClick={() => setMode("login")}>Back to login</button>
          </form>
        ) : (
          <form className="checkout-form account-form" onSubmit={handleAccessSubmit}>
            {mode === "register" && (
              <>
                <label>
                  Full name
                  <input name="fullName" autoComplete="name" maxLength="120" required />
                </label>
                <label>
                  Phone number
                  <input name="phone" type="tel" autoComplete="tel" />
                </label>
              </>
            )}
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                minLength={mode === "register" ? 12 : undefined}
                maxLength="72"
                required
              />
            </label>
            {mode === "register" && (
              <label>
                Confirm password
                <input name="confirmPassword" type="password" autoComplete="new-password" minLength="12" maxLength="72" required />
              </label>
            )}
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Please wait…" : mode === "register" ? "Create account" : "Log in"}
            </button>
            <a className="google-signin-button" href="/api/account/oauth/google">
              Continue with Google
            </a>
            {mode === "login" && (
              <button className="text-button" type="button" onClick={() => { setError(""); setMode("forgot"); }}>
                Forgot password?
              </button>
            )}
            <p className="account-switch">
              {mode === "register" ? "Already have an account?" : "New to Famebrain Store?"}
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setError("");
                  setMessage("");
                  setMode(mode === "register" ? "login" : "register");
                }}
              >
                {mode === "register" ? "Log in" : "Create account"}
              </button>
            </p>
          </form>
        )}
      </main>
    );
  }

  return (
    <main className="store-page account-page">
      <div className="account-heading">
        <div className="account-identity">
          {account.avatarUrl ? (
            <img className="profile-picture" src={account.avatarUrl} alt={`${account.fullName}'s profile`} />
          ) : (
            <div className="profile-picture profile-picture-placeholder" aria-hidden="true">
              {account.fullName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h1>Hello, {account.fullName}</h1>
            <p>{account.email}</p>
          </div>
        </div>
        <button className="text-button" type="button" onClick={handleLogout} disabled={busy}>Log out</button>
      </div>
      {(error || accountError) && <p className="form-error" role="alert">{error || accountError}</p>}
      {message && <p className="form-success" role="status">{message}</p>}

      <section className="account-section">
        <h2>Profile picture</h2>
        <label className="avatar-upload">
          Upload JPEG, PNG, or WebP (max 2 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarChange} disabled={busy} />
        </label>
        {account.avatarUrl && (
          <button className="text-button remove-button" type="button" onClick={handleAvatarDelete} disabled={busy}>
            Remove profile picture
          </button>
        )}
      </section>

      <section className="account-section">
        <h2>Edit profile</h2>
        <form className="account-profile-form" onSubmit={handleProfileSubmit} key={account.id}>
          <label>
            Full name
            <input name="fullName" defaultValue={account.fullName} maxLength="120" required />
          </label>
          <label>
            Phone number
            <input name="phone" type="tel" defaultValue={account.phone} maxLength="40" />
          </label>
          <label>
            Email address
            <input value={account.email} readOnly aria-describedby="email-note" />
            <small id="email-note">Email address is used to sign in and cannot be changed here.</small>
          </label>
          <button className="primary-button" type="submit" disabled={busy}>Save profile</button>
        </form>
      </section>

      <section className="account-section">
        <div className="section-heading">
          <h2>Delivery addresses</h2>
          <span>{account.addresses.length} saved</span>
        </div>
        {account.addresses.length > 0 && (
          <div className="address-list">
            {account.addresses.map((address) => (
              <article className="address-card" key={address.id}>
                <div>
                  <strong>{address.label}</strong>
                  {address.isDefault && <span className="default-address">Default</span>}
                  <p>{address.address}, {address.city}, {address.state} {address.postalCode}</p>
                </div>
                <div className="address-actions">
                  <button className="text-button" type="button" onClick={() => beginAddressEdit(address)}>Edit</button>
                  <button className="text-button remove-button" type="button" onClick={() => handleAddressDelete(address)} disabled={busy}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        )}
        <form className="account-profile-form address-form" onSubmit={handleAddressSubmit}>
          <h3>{editingAddressId ? "Edit address" : "Add delivery address"}</h3>
          <label>
            Address label
            <input
              name="label"
              value={addressForm.label}
              onChange={(event) => setAddressForm({ ...addressForm, label: event.target.value })}
              maxLength="40"
              placeholder="Home, Office…"
              required
            />
          </label>
          <label>
            Street address
            <textarea
              name="address"
              value={addressForm.address}
              onChange={(event) => setAddressForm({ ...addressForm, address: event.target.value })}
              rows="2"
              maxLength="300"
              required
            />
          </label>
          <div className="form-row">
            <label>
              City
              <input
                name="city"
                value={addressForm.city}
                onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })}
                required
              />
            </label>
            <label>
              State
              <select
                name="state"
                value={addressForm.state}
                onChange={(event) => setAddressForm({ ...addressForm, state: event.target.value })}
                required
              >
                <option value="" disabled>Select a state or territory</option>
                {nigerianStates.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>
            </label>
          </div>
          <label>
            Postal code (optional)
            <input
              name="postalCode"
              value={addressForm.postalCode}
              onChange={(event) => setAddressForm({ ...addressForm, postalCode: event.target.value })}
              maxLength="20"
            />
          </label>
          <label className="checkbox-label">
            <input name="isDefault" type="checkbox" checked={addressForm.isDefault} onChange={(event) => setAddressForm({ ...addressForm, isDefault: event.target.checked })} />
            Set as default delivery address
          </label>
          <div className="account-form-actions">
            <button className="primary-button" type="submit" disabled={busy}>
              {editingAddressId ? "Save address" : "Add address"}
            </button>
            {editingAddressId && (
              <button
                className="text-button"
                type="button"
                onClick={() => { setEditingAddressId(""); setAddressForm(EMPTY_ADDRESS); }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="account-section">
        <div className="section-heading">
          <h2>Wishlist</h2>
          <span>{account.wishlist.length} saved</span>
        </div>
        {account.wishlist.length === 0 ? (
          <p>Your wishlist is empty. Save products while browsing the store.</p>
        ) : (
          <div className="wishlist-list">
            {account.wishlist.map((product) => (
              <article className="wishlist-item" key={product.id}>
                <img src={product.image} alt="" />
                <div>
                  <strong>{product.name}</strong>
                  <p>₦{product.price.toLocaleString("en-NG")}</p>
                </div>
                <button className="text-button remove-button" type="button" onClick={() => onRemoveWishlist(product.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="account-section cart-account-section">
        <div>
          <h2>Shopping cart</h2>
          <p>{cartItems.reduce((sum, item) => sum + item.quantity, 0)} items in your cart</p>
        </div>
        <button className="primary-button" type="button" onClick={onManageCart}>Manage cart</button>
      </section>
    </main>
  );
}

export default AccountPage;
