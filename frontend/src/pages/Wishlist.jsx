import { useState, useEffect } from 'react';
import Header from '../components/Header';

const Wishlist = ({ user, onLogout }) => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const saved = localStorage.getItem(`wishlist_${user.id}`);
    if (saved) setItems(JSON.parse(saved));
  }, [user.id]);

  const removeItem = (productId) => {
    const updated = items.filter((item) => item.id !== productId);
    setItems(updated);
    localStorage.setItem(`wishlist_${user.id}`, JSON.stringify(updated));
  };

  const addToCart = (item) => {
    const cartKey = `cart_${user.id}`;
    const saved = localStorage.getItem(cartKey);
    const cart = saved ? JSON.parse(saved) : [];
    cart.push(item);
    localStorage.setItem(cartKey, JSON.stringify(cart));
    removeItem(item.id);
  };

  return (
    <div className="shopping-page-shell">
      <Header onLogout={onLogout} />
      <div className="shopping-container">
        <h1>Your Wishlist</h1>
        <p className="section-note">Items you have bookmarked for later.</p>

        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">❤️</div>
            <p>Your wishlist is empty</p>
          </div>
        ) : (
          <div className="wishlist-grid">
            {items.map((item) => (
              <div key={item.id} className="wishlist-card">
                <div className="card-header">{item.name}</div>
                <p className="card-desc">{item.description}</p>
                <div className="card-footer">
                  <span className="card-price">₹{item.price}</span>
                  <div className="card-actions">
                    <button
                      className="secondary-button"
                      onClick={() => addToCart(item)}
                    >
                      Add to Cart
                    </button>
                    <button
                      className="danger-button small-btn"
                      onClick={() => removeItem(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Wishlist;
