import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { createOrder } from '../api';

const Cart = ({ user, onLogout }) => {
  const [items, setItems] = useState([]);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const commonCities = [
    'Bangalore', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai',
    'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Other'
  ];

  useEffect(() => {
    const saved = localStorage.getItem(`cart_${user.id}`);
    if (saved) setItems(JSON.parse(saved));
  }, [user.id]);

  const removeItem = (productId) => {
    const updated = items.filter((item) => item.id !== productId);
    setItems(updated);
    localStorage.setItem(`cart_${user.id}`, JSON.stringify(updated));
  };

  const getTotalPrice = () => {
    return items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2);
  };

  const handleCheckout = async () => {
    setError('');
    if (items.length === 0) {
      setError('Your cart is empty');
      return;
    }
    if (!city) {
      setError('Please select your city');
      return;
    }

    setIsCheckingOut(true);
    const totalPrice = parseFloat(getTotalPrice());

    try {
      const token = localStorage.getItem('cip_token');
      const data = await createOrder(token, {
        items,
        totalPrice,
        paymentMethod,
        city,
        cardLast4: null
      });
      localStorage.removeItem(`cart_${user.id}`);
      setItems([]);
      
      // Show success and redirect
      alert(`Order placed successfully! Order ID: ${data.orderId}\nTransaction ID: ${data.transactionId}`);
      navigate('/orders');
    } catch (err) {
      setError('Failed to process order: ' + err.message);
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="shopping-page-shell">
      <Header onLogout={onLogout} />
      <div className="shopping-container">
        <h1>Shopping Cart</h1>
        <p className="section-note">Items you have added for checkout.</p>
        
        {error && <div className="error-message">{error}</div>}
        
        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🛒</div>
            <p>Your cart is currently empty</p>
          </div>
        ) : (
          <div className="shopping-grid">
            {items.map((item) => (
              <div key={item.id} className="shopping-item">
                <div className="item-details">
                  <h3>{item.name}</h3>
                  <span className="item-qty">Qty: {item.quantity}</span>
                  <span className="item-price">₹{item.price}</span>
                </div>
                <div className="item-total">
                  <strong>₹{(item.price * item.quantity).toFixed(2)}</strong>
                  <button
                    className="danger-button small-btn"
                    onClick={() => removeItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <div className="cart-summary">
              <h3>Cart Summary</h3>
              <div className="summary-row">
                <span>Total Items:</span>
                <strong>{items.length}</strong>
              </div>
              <div className="summary-row">
                <span>Total Amount:</span>
                <strong className="total-price">₹{getTotalPrice()}</strong>
              </div>
              
              <div className="payment-section">
                <h4>Payment Method</h4>
                <div className="payment-options">
                  <label>
                    <input 
                      type="radio" 
                      value="cash_on_delivery" 
                      checked={paymentMethod === 'cash_on_delivery'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    Cash on Delivery
                  </label>
                  <label>
                    <input 
                      type="radio" 
                      value="credit_card" 
                      checked={paymentMethod === 'credit_card'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    Credit/Debit Card
                  </label>
                  <label>
                    <input 
                      type="radio" 
                      value="upi" 
                      checked={paymentMethod === 'upi'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    UPI Payment
                  </label>
                </div>
              </div>

              <div className="location-section">
                <h4>Delivery City</h4>
                <select 
                  value={city} 
                  onChange={(e) => setCity(e.target.value)}
                  className="filter-select"
                >
                  <option value="">Select City</option>
                  {commonCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {city === 'Other' && (
                  <input 
                    type="text" 
                    placeholder="Enter your city" 
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="search-input"
                    style={{ marginTop: '10px' }}
                  />
                )}
              </div>

              <button 
                type="button"
                className="main-button"
                onClick={handleCheckout}
                disabled={isCheckingOut}
              >
                {isCheckingOut ? 'Processing...' : 'Proceed to Checkout'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Cart;
