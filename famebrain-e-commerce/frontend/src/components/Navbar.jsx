function Navbar({ cartItemCount = 0, isAuthenticated = false, onNavigate, onCartClick, onAccountClick }) {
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
        <button className="cart-link" type="button" onClick={onCartClick}
          aria-label={`Shopping cart, ${cartItemCount} items`}>
          <svg className="cart-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.9-1.4L22 8H6" />
            <circle cx="10" cy="20" r="1.3" />
            <circle cx="18" cy="20" r="1.3" />
          </svg>
          <span className="cart-count" aria-hidden="true">{cartItemCount}</span>
        </button>
        <details className="nav-account-menu">
          <summary aria-label="Open account menu">
            <svg className="menu-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </summary>
          <div className="nav-account-options">
            <button
              type="button"
              onClick={(event) => {
                event.currentTarget.closest("details").open = false;
                onAccountClick();
              }}
            >
              {isAuthenticated ? "My account" : "Sign in or create account"}
            </button>
          </div>
        </details>
      </div>
    </nav>
  );
}

export default Navbar;