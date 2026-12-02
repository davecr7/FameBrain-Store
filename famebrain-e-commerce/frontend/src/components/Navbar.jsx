function Navbar({ cartItemCount = 0, onNavigate, onCartClick, onAdminClick, onAccountClick }) {
  return (
    <nav className="navbar">
      <a className="logo" href="#top" onClick={onNavigate}>
        Famebrain<span>Store</span>
      </a>
      <ul className="nav-links">
        <li><a href="#top" onClick={onNavigate}>Home</a></li>
        <li><a href="#products" onClick={onNavigate}>Shop</a></li>
        <li><a href="#categories" onClick={onNavigate}>Categories</a></li>
      </ul>

      <div className="nav-actions">
        <button className="nav-button" type="button" onClick={onAccountClick}>Account</button>
        <button className="nav-button" type="button" onClick={onAdminClick}>Admin</button>
        <button className="cart-link" type="button" onClick={onCartClick}
          aria-label={`Shopping cart, ${cartItemCount} items`}>
          Cart <span className="cart-count" aria-hidden="true">{cartItemCount}</span>
        </button>
      </div>
    </nav>
  );
}

export default Navbar;