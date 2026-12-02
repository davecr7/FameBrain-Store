function OrderConfirmation({ order, onContinueShopping }) {
  return (
    <main className="store-page confirmation-page">
      <div className="confirmation-card">
        <p className="confirmation-mark" aria-hidden="true">✓</p>
        <h1>Order received!</h1>
        <p>Your order has been saved. The store will process it using the selected payment method.</p>
        <p><strong>Order reference:</strong> {order.reference}</p>
        <p><strong>Placed:</strong> {new Date(order.placedAt).toLocaleString()}</p>

        <section className="confirmation-details">
          <h2>Delivery to</h2>
          <p>{order.customer.fullName}</p>
          <p>{order.customer.address}, {order.customer.city}, {order.customer.state}</p>
          <p>{order.customer.email} · {order.customer.phone}</p>
          <p><strong>Payment:</strong> {order.customer.paymentMethod}</p>
        </section>

        <section className="confirmation-details">
          <h2>Items</h2>
          {order.items.map((item) => (
            <p key={item.id}>
              {item.name} × {item.quantity}
              <strong> — ₦{(item.price * item.quantity).toLocaleString("en-NG")}</strong>
            </p>
          ))}
          <p className="summary-total">
            <span>Total</span>
            <strong>₦{order.total.toLocaleString("en-NG")}</strong>
          </p>
        </section>
        <button className="primary-button" type="button" onClick={onContinueShopping}>
          Continue shopping
        </button>
      </div>
    </main>
  );
}

export default OrderConfirmation;
