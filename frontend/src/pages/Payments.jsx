import { useState, useEffect } from 'react';
import Header from '../components/Header';

const Payments = ({ user, onLogout }) => {
  const [savedCards, setSavedCards] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardForm, setCardForm] = useState({
    cardholderName: '',
    fullCardNumber: '',
    expiryMonth: '',
    expiryYear: ''
  });
  const [cardOtpSent, setCardOtpSent] = useState(false);
  const [cardOtpInput, setCardOtpInput] = useState('');
  const [cardOtpVerified, setCardOtpVerified] = useState(false);
  const [isSavingCard, setIsSavingCard] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  useEffect(() => {
    fetchPaymentData();
  }, []);

  const fetchPaymentData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('cip_token');

      const cardsResponse = await fetch('/api/orders/cards/list', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (cardsResponse.ok) {
        const cardsData = await cardsResponse.json();
        setSavedCards(cardsData.cards || []);
      }

      const historyResponse = await fetch('/api/orders/history', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (historyResponse.ok) {
        const historyData = await historyResponse.json();
        setPaymentHistory(historyData.payments || []);
      }
    } catch (err) {
      setError('Failed to load payment data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const validateCardNumber = (number) => {
    return /^\d{16}$/.test(number.replace(/\s+/g, ''));
  };

  const handleSendCardOtp = async () => {
    setError('');

    if (!cardForm.cardholderName || !validateCardNumber(cardForm.fullCardNumber) || !cardForm.expiryMonth || !cardForm.expiryYear) {
      setError('Please fill valid card details before sending OTP.');
      return;
    }

    setIsSendingOtp(true);
    try {
      const token = localStorage.getItem('cip_token');
      const response = await fetch('/api/orders/cards/otp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send OTP');
      }
      setCardOtpSent(true);
      setCardOtpVerified(false);
      alert(process.env.NODE_ENV === 'development' ? `Demo OTP: ${data.otp}` : 'OTP sent to your registered mobile');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyCardOtp = async () => {
    setError('');

    if (!cardOtpInput) {
      setError('Enter the OTP sent to your mobile.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const token = localStorage.getItem('cip_token');
      const response = await fetch('/api/orders/cards/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ otp: cardOtpInput })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'OTP verification failed');
      }
      setCardOtpVerified(true);
      setError('Card OTP verified. You may now save your card.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSaveCard = async (e) => {
    e.preventDefault();
    setError('');

    if (!cardOtpVerified) {
      setError('Please verify the OTP sent to your mobile before saving the card.');
      return;
    }
    if (!validateCardNumber(cardForm.fullCardNumber)) {
      setError('Enter a valid 16-digit card number.');
      return;
    }

    setIsSavingCard(true);
    try {
      const token = localStorage.getItem('cip_token');
      const response = await fetch('/api/orders/cards/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          cardholderName: cardForm.cardholderName,
          cardLast4: cardForm.fullCardNumber.slice(-4),
          expiryMonth: cardForm.expiryMonth,
          expiryYear: cardForm.expiryYear
        })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to save card');
      }
      setCardForm({ cardholderName: '', fullCardNumber: '', expiryMonth: '', expiryYear: '' });
      setCardOtpInput('');
      setCardOtpSent(false);
      setCardOtpVerified(false);
      setShowAddCard(false);
      fetchPaymentData();
      alert('Card saved successfully!');
    } catch (err) {
      setError('Error saving card: ' + err.message);
    } finally {
      setIsSavingCard(false);
    }
  };

  return (
    <div className="shopping-page-shell">
      <Header onLogout={onLogout} />
      <div className="shopping-container">
        <h1>💳 Payment Methods & History</h1>
        <p className="section-note">Manage saved cards and verify payments securely.</p>

        {error && <div className="error-message">{error}</div>}
        {loading && <div className="loading">Loading payment data...</div>}

        {!loading && (
          <>
            <section className="payments-section">
              <div className="section-header">
                <h2>Saved Cards</h2>
                <button className="secondary-button" onClick={() => setShowAddCard(!showAddCard)}>
                  {showAddCard ? '× Cancel' : '+ Add Card'}
                </button>
              </div>

              {showAddCard && (
                <form onSubmit={handleSaveCard} className="card-form">
                  <label>
                    <span>Card Holder Name</span>
                    <input
                      type="text"
                      value={cardForm.cardholderName}
                      onChange={(e) => setCardForm({ ...cardForm, cardholderName: e.target.value })}
                      placeholder="John Doe"
                      required
                    />
                  </label>
                  <label>
                    <span>Card Number</span>
                    <input
                      type="text"
                      value={cardForm.fullCardNumber}
                      onChange={(e) => setCardForm({
                        ...cardForm,
                        fullCardNumber: e.target.value.replace(/\D/g, '').slice(0, 16)
                      })}
                      placeholder="1234 5678 9012 3456"
                      maxLength="16"
                      required
                    />
                  </label>
                  <div className="expiry-group">
                    <label>
                      <span>Expiry Month</span>
                      <select
                        value={cardForm.expiryMonth}
                        onChange={(e) => setCardForm({ ...cardForm, expiryMonth: e.target.value })}
                        required
                      >
                        <option value="">MM</option>
                        {Array.from({ length: 12 }, (_, i) => (
                          <option key={i + 1} value={String(i + 1).padStart(2, '0')}>
                            {String(i + 1).padStart(2, '0')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Expiry Year</span>
                      <select
                        value={cardForm.expiryYear}
                        onChange={(e) => setCardForm({ ...cardForm, expiryYear: e.target.value })}
                        required
                      >
                        <option value="">YYYY</option>
                        {Array.from({ length: 10 }, (_, i) => {
                          const year = new Date().getFullYear() + i;
                          return (
                            <option key={year} value={String(year)}>{year}</option>
                          );
                        })}
                      </select>
                    </label>
                  </div>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleSendCardOtp}
                    disabled={isSendingOtp || !validateCardNumber(cardForm.fullCardNumber)}
                  >
                    {isSendingOtp ? 'Sending OTP...' : cardOtpSent ? 'Resend OTP' : 'Send OTP'}
                  </button>

                  {cardOtpSent && (
                    <label>
                      <span>Enter Mobile OTP</span>
                      <input
                        type="text"
                        value={cardOtpInput}
                        onChange={(e) => setCardOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        maxLength="6"
                        required
                      />
                    </label>
                  )}

                  {cardOtpSent && (
                    <button
                      type="button"
                      className="main-button"
                      onClick={handleVerifyCardOtp}
                      disabled={isVerifyingOtp || !cardOtpInput}
                    >
                      {isVerifyingOtp ? 'Verifying OTP...' : cardOtpVerified ? 'Verified' : 'Verify OTP'}
                    </button>
                  )}

                  {cardOtpVerified && (
                    <div className="success-message">OTP verified. You can now save this card.</div>
                  )}

                  <button
                    type="submit"
                    className="main-button"
                    disabled={!cardOtpVerified || isSavingCard}
                  >
                    {isSavingCard ? 'Saving card...' : 'Save Card'}
                  </button>
                </form>
              )}

              {savedCards.length === 0 ? (
                <div className="empty-state">
                  <p>No saved cards yet</p>
                </div>
              ) : (
                <div className="cards-list">
                  {savedCards.map((card) => (
                    <div key={card.id} className="card-item">
                      <div className="card-visual">
                        <div className="card-display">
                          <div className="card-chip">💳</div>
                          <div className="card-number">xxxx xxxx xxxx {card.cardLast4}</div>
                          <div className="card-details">
                            <span className="card-name">{card.cardholderName}</span>
                            <span className="card-expiry">
                              {String(card.expiryMonth).padStart(2, '0')}/{card.expiryYear}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="card-meta">
                        <small>Added: {new Date(card.createdAt).toLocaleDateString('en-IN')}</small>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="payments-section">
              <h2>Payment History</h2>
              {paymentHistory.length === 0 ? (
                <div className="empty-state">
                  <p>No payment history yet</p>
                </div>
              ) : (
                <div className="payments-table">
                  {paymentHistory.map((payment) => (
                    <div key={payment.paymentId} className="payment-row">
                      <div className="payment-main">
                        <div className="payment-info">
                          <h4>Order #{payment.orderId}</h4>
                          <div className="payment-details">
                            <span className="payment-id">Payment ID: {payment.paymentId}</span>
                            <span className="payment-method">Method: {payment.method}</span>
                            {payment.cardLast4 && (
                              <span className="payment-card">Card: xxxx xxxx xxxx {payment.cardLast4}</span>
                            )}
                          </div>
                        </div>
                        <div className="payment-amount">
                          <strong className="amount">₹{payment.amount.toFixed(2)}</strong>
                          <span className={`status-badge status-${payment.status}`}>
                            {payment.status.toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <div className="payment-meta">
                        <span className="payment-date">
                          {new Date(payment.paymentDate).toLocaleString('en-IN')}
                        </span>
                        {payment.city && (
                          <span className="payment-city">📍 {payment.city}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default Payments;
