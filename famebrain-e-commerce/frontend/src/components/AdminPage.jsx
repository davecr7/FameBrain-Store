import { useCallback, useEffect, useState } from "react";
import {
  createProduct,
  deleteProduct,
  getAdminOrders,
  getAdminSession,
  getProducts,
  loginAdmin,
  logoutAdmin,
  updateProduct,
} from "../api";

const EMPTY_PRODUCT = {
  name: "",
  price: "",
  category: "",
  description: "",
  size: "",
  color: "",
  material: "",
  stockQuantity: "",
  image: "",
};

function AdminPage({ onProductsChanged, onExit }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [productImageFile, setProductImageFile] = useState(null);
  const [imageInputVersion, setImageInputVersion] = useState(0);
  const [editingProductId, setEditingProductId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function resetProductForm() {
    setProductForm(EMPTY_PRODUCT);
    setProductImageFile(null);
    setImageInputVersion((version) => version + 1);
    setEditingProductId(null);
  }

  const loadAdminData = useCallback(async () => {
    const [nextProducts, nextOrders] = await Promise.all([getProducts(), getAdminOrders()]);
    setProducts(nextProducts);
    setOrders(nextOrders);
    onProductsChanged();
  }, [onProductsChanged]);

  useEffect(() => {
    getAdminSession()
      .then(async ({ authenticated: hasSession }) => {
        setAuthenticated(hasSession);
        if (hasSession) {
          await loadAdminData();
        }
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setCheckingSession(false));
  }, [loadAdminData]);

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await loginAdmin(email, password);
      setAuthenticated(true);
      setPassword("");
      await loadAdminData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setError("");
    try {
      await logoutAdmin();
      setAuthenticated(false);
      setProducts([]);
      setOrders([]);
      resetProductForm();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleProductSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const product = {
      ...productForm,
      price: Number(productForm.price),
      stockQuantity: Number(productForm.stockQuantity),
    };

    try {
      if (editingProductId) {
        await updateProduct(editingProductId, product, productImageFile);
      } else {
        await createProduct(product, productImageFile);
      }
      resetProductForm();
      await loadAdminData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function startEditing(product) {
    setEditingProductId(product.id);
    setProductForm({
      name: product.name,
      price: String(product.price),
      category: product.category,
      description: product.description || "",
      size: product.size || "",
      color: product.color || "",
      material: product.material || "",
      stockQuantity: String(product.stockQuantity),
      image: product.image,
    });
    setProductImageFile(null);
    setImageInputVersion((version) => version + 1);
  }

  async function handleDelete(product) {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      await deleteProduct(product.id);
      if (editingProductId === product.id) {
        resetProductForm();
      }
      await loadAdminData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (checkingSession) {
    return <main className="store-page"><p role="status">Checking admin session…</p></main>;
  }

  if (!authenticated) {
    return (
      <main className="store-page admin-page">
        <h1>Admin login</h1>
        {error && <p className="form-error" role="alert">{error}</p>}
        <form className="checkout-form admin-login-form" onSubmit={handleLogin}>
          <label>
            Admin email
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <button className="text-button" type="button" onClick={onExit}>Back to store</button>
        </form>
      </main>
    );
  }

  return (
    <main className="store-page admin-page">
      <div className="admin-heading">
        <h1>Store administration</h1>
        <div>
          <button className="text-button" type="button" onClick={onExit}>View store</button>
          <button className="text-button" type="button" onClick={handleLogout} disabled={busy}>Log out</button>
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="admin-section">
        <h2>{editingProductId ? "Edit product" : "Add a product"}</h2>
        <form className="admin-product-form" onSubmit={handleProductSubmit}>
          <label>
            Product name
            <input
              value={productForm.name}
              onChange={(event) => setProductForm({ ...productForm, name: event.target.value })}
              maxLength="120"
              required
            />
          </label>
          <label>
            Price (NGN)
            <input
              type="number"
              min="1"
              step="1"
              value={productForm.price}
              onChange={(event) => setProductForm({ ...productForm, price: event.target.value })}
              required
            />
          </label>
          <label>
            Category
            <input
              value={productForm.category}
              onChange={(event) => setProductForm({ ...productForm, category: event.target.value })}
              maxLength="80"
              required
            />
          </label>
          <label className="admin-description-field">
            Product description
            <textarea
              value={productForm.description}
              onChange={(event) => setProductForm({ ...productForm, description: event.target.value })}
              maxLength="2000"
              rows="4"
              required
            />
            <small>Include useful product details. Add the size, color, and material or quality below; enter “Not applicable” when needed.</small>
          </label>
          <label>
            Size or size range
            <input
              value={productForm.size}
              onChange={(event) => setProductForm({ ...productForm, size: event.target.value })}
              maxLength="100"
              placeholder="e.g. M–XL, 40–44, One size, or Not applicable"
              required
            />
          </label>
          <label>
            Color
            <input
              value={productForm.color}
              onChange={(event) => setProductForm({ ...productForm, color: event.target.value })}
              maxLength="80"
              placeholder="e.g. Black, Blue, or Multicolor"
              required
            />
          </label>
          <label className="admin-description-field">
            Material or quality
            <input
              value={productForm.material}
              onChange={(event) => setProductForm({ ...productForm, material: event.target.value })}
              maxLength="200"
              placeholder="e.g. Cotton, stainless steel, or premium leather"
              required
            />
          </label>
          <label>
            Stock quantity
            <input
              type="number"
              min="0"
              step="1"
              value={productForm.stockQuantity}
              onChange={(event) => setProductForm({ ...productForm, stockQuantity: event.target.value })}
              required
            />
          </label>
          <label className="admin-image-field">
            Image path or HTTPS URL
            <input
              type="text"
              value={productForm.image.startsWith("data:image/") ? "" : productForm.image}
              onChange={(event) => {
                setProductForm({ ...productForm, image: event.target.value });
                if (productImageFile) {
                  setProductImageFile(null);
                  setImageInputVersion((version) => version + 1);
                }
              }}
              placeholder={productForm.image.startsWith("data:image/") ? "Uploaded image (kept unless replaced)" : "/images/products/item.png"}
              maxLength="500"
              required={!productImageFile && !productForm.image}
            />
          </label>
          <label className="admin-image-field">
            Or upload an image from your device (JPEG, PNG, or WebP; 2 MB max)
            <input
              key={imageInputVersion}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) {
                  return;
                }
                if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
                  setProductImageFile(null);
                  setError("Choose a JPEG, PNG, or WebP image no larger than 2 MB.");
                  event.target.value = "";
                  return;
                }
                setError("");
                setProductImageFile(file);
              }}
            />
          </label>
          <div className="admin-form-actions">
            <button className="primary-button" type="submit" disabled={busy}>
              {busy ? "Saving…" : editingProductId ? "Save changes" : "Add product"}
            </button>
            {editingProductId && (
              <button
                className="text-button"
                type="button"
                onClick={resetProductForm}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="admin-section">
        <h2>Products ({products.length})</h2>
        {products.length === 0 ? (
          <p>No products found.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category}</td>
                    <td>₦{product.price.toLocaleString("en-NG")}</td>
                    <td>{product.stockQuantity}</td>
                    <td className="admin-row-actions">
                      <button className="text-button" type="button" onClick={() => startEditing(product)}>Edit</button>
                      <button className="text-button remove-button" type="button" onClick={() => handleDelete(product)} disabled={busy}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-section">
        <h2>Customer orders ({orders.length})</h2>
        {orders.length === 0 ? (
          <p>No customer orders yet.</p>
        ) : (
          <div className="admin-orders">
            {orders.map((order) => (
              <article className="admin-order" key={order.id}>
                <div className="admin-order-heading">
                  <h3>{order.reference}</h3>
                  <span>{order.status} · {new Date(order.placedAt).toLocaleString()}</span>
                </div>
                <p><strong>{order.customer.fullName}</strong> · {order.customer.email} · {order.customer.phone}</p>
                <p>{order.customer.address}, {order.customer.city}, {order.customer.state}</p>
                <ul>
                  {order.items.map((item) => (
                    <li key={`${order.id}-${item.id}`}>
                      {item.name} × {item.quantity} — ₦{(item.price * item.quantity).toLocaleString("en-NG")}
                    </li>
                  ))}
                </ul>
                <p className="admin-order-total">Total: ₦{order.total.toLocaleString("en-NG")}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default AdminPage;
