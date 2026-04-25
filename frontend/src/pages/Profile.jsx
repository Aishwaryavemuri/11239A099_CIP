import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { getProducts } from '../api';

const Profile = ({ user, onLogout, token }) => {
  const [cartCount, setCartCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  const [products, setProducts] = useState([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);

  useEffect(() => {
    const cart = localStorage.getItem(`cart_${user.id}`);
    const wishlist = localStorage.getItem(`wishlist_${user.id}`);
    const orders = localStorage.getItem(`orders_${user.id}`);

    setCartCount(cart ? JSON.parse(cart).length : 0);
    setWishlistCount(wishlist ? JSON.parse(wishlist).length : 0);
    setOrderCount(orders ? JSON.parse(orders).length : 0);

    // Load admin data if admin user
    if (user.role === 'admin' && token) {
      loadAdminData();
    }
  }, [user.id, user.role, token]);

  const loadAdminData = async () => {
    try {
      const data = await getProducts(token);
      const prods = data.products || [];
      setProducts(prods);
      
      const revenue = prods.reduce((sum, p) => sum + (p.price * (p.quantity || 0)), 0);
      setTotalRevenue(revenue);
      
      const lowStock = prods.filter(p => p.quantity < 50).length;
      setLowStockCount(lowStock);
    } catch (err) {
      console.log('Error loading admin data:', err);
    }
  };

  return (
    <div className="dashboard-shell profile-view">
      <Sidebar user={user} onLogout={onLogout} />
      <div className="main-view">
        <Header />
        <div className="profile-content">
          <div className="profile-header">
            <div className="profile-avatar-large">{user.name.charAt(0).toUpperCase()}</div>
            <div className="profile-info">
              <h1>{user.name}</h1>
              <span className="profile-role">{user.role === 'admin' ? 'Store Manager' : 'Customer'}</span>
            </div>
          </div>

          <div className="profile-details-grid">
            <div className="detail-card">
              <span className="detail-label">Email Address</span>
              <span className="detail-value">{user.email}</span>
            </div>
            <div className="detail-card">
              <span className="detail-label">Phone Number</span>
              <span className="detail-value">{user.phone}</span>
            </div>
            <div className="detail-card">
              <span className="detail-label">Account Role</span>
              <span className="detail-value">{user.role === 'admin' ? 'Manager' : 'Customer'}</span>
            </div>
            <div className="detail-card">
              <span className="detail-label">Member Since</span>
              <span className="detail-value">2026</span>
            </div>
          </div>

          <div className="shopping-summary">
            <h2>Shopping and Orders</h2>
            <div className="summary-boxes">
              <Link to="/cart" className="summary-box">
                <div className="box-icon">🛒</div>
                <div className="box-info">
                  <span className="box-count">{cartCount}</span>
                  <span className="box-label">Cart Items</span>
                </div>
              </Link>
              <Link to="/wishlist" className="summary-box">
                <div className="box-icon">❤️</div>
                <div className="box-info">
                  <span className="box-count">{wishlistCount}</span>
                  <span className="box-label">Wishlist Items</span>
                </div>
              </Link>
              <Link to="/orders" className="summary-box">
                <div className="box-icon">📦</div>
                <div className="box-info">
                  <span className="box-count">{orderCount}</span>
                  <span className="box-label">Orders Placed</span>
                </div>
              </Link>
            </div>
          </div>

          {user.role === 'admin' && (
            <div className="manager-summary">
              <h2>Store Management Overview</h2>
              <div className="summary-boxes">
                <Link to="/dashboard" className="summary-box">
                  <div className="box-icon">📊</div>
                  <div className="box-info">
                    <span className="box-count">{products.length}</span>
                    <span className="box-label">Vegetables Listed</span>
                  </div>
                </Link>
                <Link to="/dashboard/trends" className="summary-box">
                  <div className="box-icon">💰</div>
                  <div className="box-info">
                    <span className="box-count">₹{totalRevenue.toLocaleString()}</span>
                    <span className="box-label">Total Revenue</span>
                  </div>
                </Link>
                <Link to="/dashboard" className="summary-box">
                  <div className="box-icon">📈</div>
                  <div className="box-info">
                    <span className="box-count">{lowStockCount}</span>
                    <span className="box-label">Low Stock Items</span>
                  </div>
                </Link>
              </div>
            </div>
          )}

          <div className="profile-actions">
            <Link className="secondary-button" to="/dashboard">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
