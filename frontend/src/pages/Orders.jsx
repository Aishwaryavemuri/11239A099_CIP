import { useState, useEffect } from 'react';
import Header from '../components/Header';
import { getOrders } from '../api';

const Orders = ({ user, onLogout }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('cip_token');
      const data = await getOrders(token);
      setOrders(data.orders || []);
    } catch (err) {
      setError('Failed to load orders: ' + err.message);
      // Fallback to localStorage
      const saved = localStorage.getItem(`orders_${user.id}`);
      if (saved) setOrders(JSON.parse(saved));
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    const classes = {
      'pending': 'status-pending',
      'processing': 'status-processing',
      'shipped': 'status-shipped',
      'delivered': 'status-delivered',
      'cancelled': 'status-cancelled',
      'failed': 'status-failed'
    };
    return classes[status] || 'status-pending';
  };

  return (
    <div className="shopping-page-shell">
      <Header onLogout={onLogout} />
      <div className="shopping-container">
        <h1>Order History</h1>
        <p className="section-note">View all your previous and current orders.</p>

        {error && <div className="error-message">{error}</div>}
        {loading && <div className="loading">Loading your orders...</div>}

        {!loading && orders.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📦</div>
            <p>No orders placed yet</p>
          </div>
        ) : (
          <div className="orders-list">
            {orders.map((order) => (
              <div key={order.id} className="order-card">
                <div className="order-header">
                  <span className="order-id">Order #{order.id}</span>
                  <span className={`order-status ${getStatusBadgeClass(order.status)}`}>
                    {order.status.toUpperCase()}
                  </span>
                </div>
                <div className="order-items">
                  {order.items && order.items.map((item, idx) => (
                    <div key={`${order.id}-${idx}`} className="order-item">
                      <span>{item.name}</span>
                      <span>x{item.quantity}</span>
                      <strong>₹{(item.price * item.quantity).toFixed(2)}</strong>
                    </div>
                  ))}
                </div>
                <div className="order-footer">
                  <div className="order-dates">
                    <span className="order-date">
                      📅 Ordered: {new Date(order.createdAt).toLocaleDateString('en-IN')}
                    </span>
                    {order.deliveredAt && (
                      <span className="order-delivered">
                        ✓ Delivered: {new Date(order.deliveredAt).toLocaleDateString('en-IN')}
                      </span>
                    )}
                  </div>
                  {order.city && (
                    <span className="order-location">📍 Location: {order.city}</span>
                  )}
                  <strong className="order-total">₹{order.totalPrice.toFixed(2)}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Orders;
