function ProductCard({
  product,
  quantityInCart = 0,
  disablePurchase = false,
  isWishlisted = false,
  onAddToCart,
  onToggleWishlist,
}) {
  const isAvailable = quantityInCart < product.stockQuantity;

  return (
    <div className="product-card">
      <div className="product-image">
        <img src={product.image} alt={product.name} />
      </div>
      <div className="product-info">
        <p className="product-category">{product.category}</p>
        <h3>{product.name}</h3>
        <p className="product-price">₦{product.price.toLocaleString("en-NG")}</p>
        <p className={isAvailable ? "in-stock" : "out-of-stock"}>
          {isAvailable ? "In Stock" : "Out of Stock"}
        </p>

        <button onClick={() => onAddToCart(product)} disabled={!isAvailable || disablePurchase}>
          {disablePurchase ? "Store Unavailable" : isAvailable ? "Add to Cart" : "Out of Stock"}
        </button>
        <button
          className="wishlist-button"
          type="button"
          aria-pressed={isWishlisted}
          onClick={() => onToggleWishlist(product)}
        >
          {isWishlisted ? "♥ Saved to Wishlist" : "♡ Save to Wishlist"}
        </button>
      </div>
    </div>
  );
}
export default ProductCard;