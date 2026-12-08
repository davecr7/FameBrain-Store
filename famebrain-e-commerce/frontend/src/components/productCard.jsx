function ProductCard({
  product,
  quantityInCart = 0,
  disablePurchase = false,
  isWishlisted = false,
  onAddToCart,
  onToggleWishlist,
  onViewDetails,
}) {
  const isAvailable = quantityInCart < product.stockQuantity;

  return (
    <article className="product-card">
      <button className="product-image product-image-button" type="button" onClick={() => onViewDetails(product)}
        aria-label={`View details for ${product.name}`}>
        <img src={product.image} alt="" />
      </button>
      <div className="product-info">
        <p className="product-category">{product.category}</p>
        <h3>
          <button className="product-name-button" type="button" onClick={() => onViewDetails(product)}>
            {product.name}
          </button>
        </h3>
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
    </article>
  );
}
export default ProductCard;