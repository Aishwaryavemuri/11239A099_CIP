import { useEffect, useState } from 'react';
import Header from '../components/Header';

const RecentlyViewed = ({ user, onLogout }) => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const saved = localStorage.getItem(`recentlyViewed_${user.id}`);
    if (saved) {
      setItems(JSON.parse(saved));
    }
  }, [user.id]);

  const clearRecent = () => {
    localStorage.removeItem(`recentlyViewed_${user.id}`);
    setItems([]);
  };

  return (
    <div className="shopping-page-shell">
      <Header onLogout={onLogout} />
      <div className="shopping-container">
        <h1>Recently Viewed</h1>
        <p className="section-note">Items you have opened recently on VeggieKart.</p>

        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">👀</div>
            <p>You have not viewed any vegetables yet.</p>
          </div>
        ) : (
          <>
            <button className="secondary-button clear-button" onClick={clearRecent}>
              Clear Recently Viewed
            </button>
            <div className="wishlist-grid">
              {items.map((item) => (
                <div key={item.id} className="wishlist-card">
                  <div className="card-header">{item.name}</div>
                  <p className="card-desc">{item.description}</p>
                  <div className="card-footer">
                    <span className="card-price">₹{item.price.toFixed(2)}</span>
                    <span>{item.quantity} in stock</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RecentlyViewed;
