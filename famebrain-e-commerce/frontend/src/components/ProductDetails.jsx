function ProductDetails({ product, onBack, onAddToCart, quantityInCart = 0, disablePurchase = false }) {
  const isAvailable = quantityInCart < product.stockQuantity;

  return (
    <main className="store-page product-details-page">
      <button className="text-button" type="button" onClick={onBack}>Back to shop</button>
      <article className="product-details">
        <div className="product-details-image">
          <img src={product.image} alt={product.name} />
        </div>
        <div className="product-details-info">
          <p className="product-category">{product.category}</p>
          <h1>{product.name}</h1>
          <p className="product-details-price">₦{product.price.toLocaleString("en-NG")}</p>
          <p>{product.description || "Product details are not available yet. Please contact us for more information."}</p>
          <p className={isAvailable ? "in-stock" : "out-of-stock"}>
            {isAvailable ? "In Stock" : "Out of Stock"}
          </p>
          <button
            className="primary-button"
            type="button"
            onClick={() => onAddToCart(product)}
            disabled={!isAvailable || disablePurchase}
          >
            {disablePurchase ? "Store Unavailable" : isAvailable ? "Add to Cart" : "Out of Stock"}
          </button>
        </div>
      </article>
    </main>
  );
}

export default ProductDetails;
