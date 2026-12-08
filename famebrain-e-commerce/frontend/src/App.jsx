import { useCallback, useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import CategorySection from "./components/categorySection";
import ProductCard from "./components/productCard";
import ProductDetails from "./components/ProductDetails";
import AccountPage from "./components/AccountPage";
import AdminPage from "./components/AdminPage";
import Cart from "./components/Cart";
import CheckoutForm from "./components/CheckoutForm";
import OrderConfirmation from "./components/OrderConfirmation";
import Footer from "./components/Footer";
import {
  addWishlistItem,
  getAccountProfile,
  getAccountSession,
  getProducts,
  placeOrder,
  removeWishlistItem,
  saveAccountCart,
} from "./api";
import fallbackProducts from "./data/fallbackProducts";
import "./App.css";

function mergeAccountCart(guestCart, profile) {
  const merged = new Map(guestCart.map((item) => [item.id, { ...item }]));

  profile.cartItems.forEach(({ product, quantity }) => {
    const currentItem = merged.get(product.id);
    const combinedQuantity = (currentItem?.quantity ?? 0) + quantity;
    if (product.stockQuantity > 0) {
      merged.set(product.id, {
        ...product,
        quantity: Math.min(combinedQuantity, product.stockQuantity),
      });
    } else {
      merged.delete(product.id);
    }
  });

  return [...merged.values()].filter((item) => item.quantity > 0);
}

function App() {
  const [products, setProducts] = useState([]);
  const [productsError, setProductsError] = useState("");
  const [catalogOffline, setCatalogOffline] = useState(false);
  const [cart, setCart] = useState([]);
  const initialQuery = new URLSearchParams(window.location.search);
  const resetToken = initialQuery.get("resetToken");
  const oauthResult = initialQuery.get("oauth");
  const oauthError = initialQuery.get("oauthError");
  const [view, setView] = useState(() => {
    if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
      return "admin";
    }
    return resetToken || oauthResult || oauthError ? "account" : "shop";
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [order, setOrder] = useState(null);
  const [cartNotification, setCartNotification] = useState("");
  const [account, setAccount] = useState(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [accountError, setAccountError] = useState(() => {
    if (oauthError === "cancelled") {
      return "Google sign-in was cancelled.";
    }
    return oauthError ? "Google sign-in could not be completed. Please try again." : "";
  });
  const [cartSyncError, setCartSyncError] = useState("");

  useEffect(() => {
    if (!oauthResult && !oauthError) {
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.delete("oauth");
    url.searchParams.delete("oauthError");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, [oauthError, oauthResult]);

  const refreshProducts = useCallback(async () => {
    try {
      setProducts(await getProducts());
      setProductsError("");
      setCatalogOffline(false);
    } catch (requestError) {
      setProducts(fallbackProducts);
      setProductsError(requestError.message);
      setCatalogOffline(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAccountSession()
      .then(async ({ authenticated }) => {
        if (!authenticated) {
          if (oauthResult && active) {
            setAccountError("Google sign-in did not establish a session. Please try again.");
          }
          return;
        }
        const profile = await getAccountProfile();
        if (active) {
          setAccount(profile);
          setCart(profile.cartItems.map(({ product, quantity }) => ({ ...product, quantity })));
        }
      })
      .catch((requestError) => {
        if (active) {
          setAccountError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setAccountLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [oauthResult]);

  useEffect(() => {
    if (!account || !accountLoaded) {
      return undefined;
    }

    let active = true;
    const timeoutId = window.setTimeout(() => {
      saveAccountCart(cart.map((item) => ({ productId: item.id, quantity: item.quantity })))
        .then(() => {
          if (active) {
            setCartSyncError("");
          }
        })
        .catch((requestError) => {
          if (active) {
            setCartSyncError(requestError.message);
          }
        });
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [cart, account, accountLoaded]);

  useEffect(() => {
    let active = true;
    getProducts()
      .then((loadedProducts) => {
        if (active) {
          setProducts(loadedProducts);
          setProductsError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setProducts(fallbackProducts);
          setProductsError(requestError.message);
          setCatalogOffline(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!cartNotification) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setCartNotification(""), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [cartNotification]);

  function handleAddToCart(product) {
    if (catalogOffline) {
      return;
    }

    setCart((currentCart) => {
      const existingProduct = currentCart.find((item) => item.id === product.id);

      if (existingProduct) {
        if (existingProduct.quantity >= product.stockQuantity) {
          return currentCart;
        }

        return currentCart.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }

      if (product.stockQuantity <= 0) {
        return currentCart;
      }

      return [...currentCart, { ...product, quantity: 1 }];
    });
    setCartNotification(`${product.name} added to your cart.`);
  }

  const cartItemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const categories = [...new Set(products.map((product) => product.category))];
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      !normalizedSearch ||
      `${product.name} ${product.category}`.toLowerCase().includes(normalizedSearch);
    const matchesCategory =
      selectedCategory === "All" || product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  function handleQuantityChange(productId, nextQuantity) {
    setCart((currentCart) =>
      currentCart.flatMap((item) => {
        if (item.id !== productId) {
          return [item];
        }

        if (nextQuantity <= 0) {
          return [];
        }

        return [{ ...item, quantity: Math.min(nextQuantity, item.stockQuantity) }];
      })
    );
  }

  async function handlePlaceOrder(customer) {
    const savedOrder = await placeOrder(
      customer,
      cart.map((item) => ({ productId: item.id, quantity: item.quantity }))
    );
    setOrder(savedOrder);
    setCart([]);
    setView("confirmation");
    refreshProducts();
  }

  function handleAccountChange(profile) {
    setAccount(profile);
    setAccountError("");
    if (!profile) {
      setCart([]);
      setCartSyncError("");
    }
  }

  function handleAccountAuthenticated(profile) {
    setAccount(profile);
    setAccountError("");
    setCartSyncError("");
    setCart((currentCart) => mergeAccountCart(currentCart, profile));
  }

  async function handleToggleWishlist(product) {
    if (catalogOffline) {
      setCartNotification("Wishlist is unavailable until the store service reconnects.");
      return;
    }

    if (!account) {
      setCartNotification("Log in to save products to your wishlist.");
      setView("account");
      return;
    }

    try {
      const alreadySaved = account.wishlist.some((item) => item.id === product.id);
      const profile = alreadySaved
        ? await removeWishlistItem(product.id)
        : await addWishlistItem(product.id);
      handleAccountChange(profile);
      setCartNotification(alreadySaved ? "Removed from your wishlist." : "Saved to your wishlist.");
    } catch (requestError) {
      setAccountError(requestError.message);
      setView("account");
    }
  }

  async function handleRemoveWishlist(productId) {
    try {
      const profile = await removeWishlistItem(productId);
      setAccount(profile);
      setAccountError("");
    } catch (requestError) {
      setAccountError(requestError.message);
    }
  }

  function showShop() {
    if (window.location.pathname.replace(/\/+$/, "") === "/admin") {
      window.history.replaceState({}, "", "/");
    }
    setView("shop");
  }

  function showProduct(product) {
    setSelectedProduct(product);
    setView("product");
  }

  return (
    <div id="top">
      {view !== "admin" && (
        <Navbar
          cartItemCount={cartItemCount}
          isAuthenticated={Boolean(account)}
          onNavigate={showShop}
          onCartClick={() => setView("cart")}
          onAccountClick={() => setView("account")}
        />
      )}
      {cartNotification && (
        <div className="cart-notification" role="status" aria-live="polite">
          {cartNotification}
        </div>
      )}

      {view === "shop" && (
        <>
          <Hero />
          <CategorySection
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />

          <section className="featured-products" id="products">
            <h2>Featured Products</h2>
            {productsError && (
              <div className="catalog-offline-notice" role="alert">
                <p>Live catalog unavailable: {productsError} Showing sample products; cart, wishlist, and checkout require the store service.</p>
                <button className="text-button" type="button" onClick={refreshProducts}>Retry connection</button>
              </div>
            )}
            <div className="product-filters">
              <label>
                <span>Search products</span>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search by name or category"
                />
              </label>
              <label>
                <span>Category</span>
                <select
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                >
                  <option value="All">All categories</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
            </div>

            {products.length === 0 ? (
              <p className="empty-state" role="status">Loading products…</p>
            ) : filteredProducts.length > 0 ? (
              <div className="product-grid">
                {filteredProducts.map((product) => {
                  const cartItem = cart.find((item) => item.id === product.id);

                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantityInCart={cartItem?.quantity ?? 0}
                      disablePurchase={catalogOffline}
                      onAddToCart={handleAddToCart}
                      onViewDetails={showProduct}
                      isWishlisted={Boolean(account?.wishlist.some((item) => item.id === product.id))}
                      onToggleWishlist={handleToggleWishlist}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="empty-state" role="status">No products match your search.</p>
            )}
          </section>
        </>
      )}

      {view === "cart" && (
        <Cart
          account={account}
          items={cart}
          onQuantityChange={handleQuantityChange}
          onRemoveItem={(productId) => handleQuantityChange(productId, 0)}
          onContinueShopping={showShop}
          onCheckout={() => setView("checkout")}
        />
      )}
      {view === "product" && selectedProduct && (
        <ProductDetails
          product={selectedProduct}
          quantityInCart={cart.find((item) => item.id === selectedProduct.id)?.quantity ?? 0}
          disablePurchase={catalogOffline}
          onAddToCart={handleAddToCart}
          onBack={showShop}
        />
      )}

      {view === "checkout" && cart.length > 0 && (
        <CheckoutForm
          key={account?.id ?? "guest"}
          account={account}
          items={cart}
          onPlaceOrder={handlePlaceOrder}
          onBackToCart={() => setView("cart")}
        />
      )}

      {view === "checkout" && cart.length === 0 && (
        <Cart
          account={account}
          items={cart}
          onQuantityChange={handleQuantityChange}
          onRemoveItem={(productId) => handleQuantityChange(productId, 0)}
          onContinueShopping={showShop}
          onCheckout={() => setView("checkout")}
        />
      )}

      {view === "confirmation" && order && (
        <OrderConfirmation order={order} onContinueShopping={showShop} />
      )}
      {view === "account" && (
        <AccountPage
          key={account?.id ?? "signed-out"}
          account={account}
          accountLoaded={accountLoaded}
          cartItems={cart}
          error={accountError}
          onAccountChange={handleAccountChange}
          onAuthenticated={handleAccountAuthenticated}
          onManageCart={() => setView("cart")}
          onRemoveWishlist={handleRemoveWishlist}
          resetToken={resetToken}
        />
      )}
      {view === "admin" && (
        <AdminPage onProductsChanged={refreshProducts} onExit={showShop} />
      )}
      {cartSyncError && <p className="form-error cart-sync-error" role="alert">{cartSyncError}</p>}
      <Footer />
    </div>
  );
}

export default App;