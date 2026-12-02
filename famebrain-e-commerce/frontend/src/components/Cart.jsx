function Cart({ items, account, onQuantityChange, onRemoveItem, onContinueShopping, onCheckout }) {
  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);

  return (
    <main className="store-page">
      <h1>Your Shopping Cart</h1>
      {account && <p className="checkout-note">Your cart is saved to your customer account.</p>}
      {items.length === 0 ? (
        <div className="empty-state">
          <p>Your cart is empty.</p>
          <button className="primary-button" type="button" onClick={onContinueShopping}>
            Continue shopping
          </button>
        </div>
      ) : (
        <>
          <div className="cart-items">
            {items.map((item) => (
              <article className="cart-item" key={item.id}>
                <img src={item.image} alt="" />
                <div className="cart-item-details">
                  <h2>{item.name}</h2>
                  <p>{item.category}</p>
                  <p className="product-price">₦{item.price.toLocaleString("en-NG")} each</p>
                </div>
                <div className="quantity-control" aria-label={`${item.name} quantity`}>
                  <button
                    type="button"
                    aria-label={`Decrease ${item.name} quantity`}
                    onClick={() => onQuantityChange(item.id, item.quantity - 1)}
                  >
                    −
                  </button>
                  <span aria-live="polite">{item.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase ${item.name} quantity`}
                    disabled={item.quantity >= item.stockQuantity}
                    onClick={() => onQuantityChange(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <strong className="cart-item-total">
                  ₦{(item.price * item.quantity).toLocaleString("en-NG")}
                </strong>
                <button className="text-button remove-button" type="button" onClick={() => onRemoveItem(item.id)}>
                  Remove
                </button>
              </article>
            ))}
          </div>

          <div className="cart-summary">
            <p>Subtotal <strong>₦{subtotal.toLocaleString("en-NG")}</strong></p>
            <p className="checkout-note">Delivery details are collected at checkout.</p>
            <button className="primary-button" type="button" onClick={onCheckout}>
              Proceed to checkout
            </button>
            <button className="text-button" type="button" onClick={onContinueShopping}>
              Continue shopping
            </button>
          </div>
        </>
      )}
    </main>
  );
}

export default Cart;
