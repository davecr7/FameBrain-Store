import { useState } from "react";
import nigerianStates from "../data/nigerianStates";

function CheckoutForm({ items, account, onPlaceOrder, onBackToCart }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const defaultAddress = account?.addresses.find((address) => address.isDefault) ?? account?.addresses[0];

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSubmitting(true);
    setError("");

    try {
      await onPlaceOrder(Object.fromEntries(formData.entries()));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="store-page">
      <h1>Checkout</h1>
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit}>
          <h2>Delivery details</h2>
          <label>
            Full name
            <input name="fullName" autoComplete="name" defaultValue={account?.fullName ?? ""} required />
          </label>
          <label>
            Email address
            <input name="email" type="email" autoComplete="email" defaultValue={account?.email ?? ""} required />
          </label>
          <label>
            Phone number
            <input name="phone" type="tel" autoComplete="tel" defaultValue={account?.phone ?? ""} required />
          </label>
          <label>
            Street address
            <textarea name="address" autoComplete="street-address" rows="3" defaultValue={defaultAddress?.address ?? ""} required />
          </label>
          <div className="form-row">
            <label>
              City
              <input name="city" autoComplete="address-level2" defaultValue={defaultAddress?.city ?? ""} required />
            </label>
            <label>
              State
              <select name="state" autoComplete="address-level1" defaultValue={defaultAddress?.state ?? ""} required>
                <option value="" disabled>Select a state or territory</option>
                {nigerianStates.map((state) => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Payment method
            <select name="paymentMethod" defaultValue="Cash on delivery">
              <option>Cash on delivery</option>
            </select>
          </label>
          <p className="checkout-note">
            Payment is cash on delivery. Your order will be saved for the store to process.
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="checkout-actions">
            <button className="text-button" type="button" onClick={onBackToCart}>Back to cart</button>
            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting ? "Placing order…" : "Place order"}
            </button>
          </div>
        </form>

        <aside className="order-summary">
          <h2>Order summary</h2>
          {items.map((item) => (
            <div className="summary-item" key={item.id}>
              <span>{item.name} × {item.quantity}</span>
              <strong>₦{(item.price * item.quantity).toLocaleString("en-NG")}</strong>
            </div>
          ))}
          <p className="summary-total">
            <span>Total</span>
            <strong>₦{total.toLocaleString("en-NG")}</strong>
          </p>
        </aside>
      </div>
    </main>
  );
}

export default CheckoutForm;
