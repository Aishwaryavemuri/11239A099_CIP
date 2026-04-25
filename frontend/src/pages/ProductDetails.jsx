import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import ProductCard from '../components/ProductCard';
import { getProductById, getPriceHistory, getProducts } from '../api';

const ProductDetails = ({ token, user, onLogout }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [suggestedProducts, setSuggestedProducts] = useState([]);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);

  useEffect(() => {
    if (!token) return;

    getProductById(token, id)
      .then((data) => setProduct(data.product))
      .catch((err) => setError(err.message));

    if (user.role === 'admin') {
      getPriceHistory(token)
        .then((data) => setHistory(data.history.filter((item) => item.productId === Number(id))))
        .catch(() => {});
    } else {
      getProducts(token)
        .then((data) => {
           let related = data.products.filter(p => p.id !== Number(id));
           // Shuffle and get 3
           related = related.sort(() => 0.5 - Math.random()).slice(0, 4);
           setSuggestedProducts(related);
        })
        .catch(() => {});
    }
  }, [token, id, user.role]);

  const addToStorage = (key, item) => {
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(key, JSON.stringify([...existing, item]));
  };

  const handleAddCart = () => {
    if (!product) return;
    const cartItem = { ...product, quantity };
    addToStorage(`cart_${user.id}`, cartItem);
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const handleAddWishlist = () => {
    if (!product) return;
    addToStorage(`wishlist_${user.id}`, product);
  };

  const incrementQuantity = () => {
    if (quantity < product.quantity) {
      setQuantity(quantity + 1);
    }
  };

  const decrementQuantity = () => {
    if (quantity > 1) {
      setQuantity(quantity - 1);
    }
  };

  if (error) {
    return (
      <div className="content-area">
        <div className="dashboard-header">
          <h1>Product not found</h1>
          <button className="secondary-button" onClick={() => navigate(-1)}>
            Back
          </button>
        </div>
        <div className="empty-message">{error}</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="content-area">
        <div className="dashboard-header">
          <h1>Loading vegetable details...</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="content-area">
      <Header onLogout={onLogout} />
      <div className="dashboard-header">
        <div>
          <h1>{product.name}</h1>
          <p>Fresh, organic vegetables delivered to your doorstep</p>
        </div>
        <button className="secondary-button" onClick={() => navigate(-1)}>
          Back
        </button>
      </div>

      <div className="product-details-page">
        <div className="product-details-card">
          <div className="product-image detail-image">
            <span>🥬</span>
          </div>
          <div className="product-detail-copy">
            <div className="product-header">
              <h2>{product.name}</h2>
              <div className="product-rating">
                <span className="stars">★★★★★</span>
                <span className="rating-text">4.8 (2.1k reviews)</span>
              </div>
            </div>
            <p className="product-description">{product.description}</p>

            <div className="product-meta">
              <span className="product-price">₹{product.price.toFixed(2)}</span>
              <span className="product-stock">{product.quantity} kg available</span>
            </div>

            <div className="quantity-selector">
              <span className="quantity-label">Quantity</span>
              <div className="quantity-controls">
                <button className="quantity-btn" onClick={decrementQuantity} disabled={quantity <= 1}>
                  -
                </button>
                <span className="quantity-value">{quantity} kg</span>
                <button className="quantity-btn" onClick={incrementQuantity} disabled={quantity >= product.quantity}>
                  +
                </button>
              </div>
            </div>

            <div className="product-actions detail-actions">
              <button
                className={`main-button ${addedToCart ? 'added' : ''}`}
                onClick={handleAddCart}
                disabled={addedToCart}
              >
                {addedToCart ? '✓ Added to Cart' : `Add to Cart - ₹${(product.price * quantity).toFixed(2)}`}
              </button>
              <button className="secondary-button" onClick={handleAddWishlist}>
                ❤️ Add to Wishlist
              </button>
            </div>

            <div className="product-features">
              <div className="feature-item">
                <span className="feature-icon">🚚</span>
                <span>Free delivery above ₹99</span>
              </div>
              <div className="feature-item">
                <span className="feature-icon">⏰</span>
                <span>Delivered in 30-45 mins</span>
              </div>
              <div className="feature-item">
                <span className="feature-icon">🌱</span>
                <span>Fresh & organic</span>
              </div>
            </div>
          </div>
        </div>

        {user.role === 'admin' && (
          <div className="price-history-box">
            <h3>Price History</h3>
            {history.length > 0 ? (
              history.map((entry) => (
                <div key={`${entry.productId}-${entry.changedAt}`} className="history-row">
                  <span className="history-name">{new Date(entry.changedAt).toLocaleDateString()}</span>
                  <span className="history-price">₹{entry.price.toFixed(2)}</span>
                </div>
              ))
            ) : (
              <div className="empty-message">No price history available for this product.</div>
            )}
          </div>
        )}

        {user.role !== 'admin' && suggestedProducts.length > 0 && (
          <div className="suggested-products-section" style={{ marginTop: '40px' }}>
            <h3 style={{ marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px' }}>Suggested Items You May Like</h3>
            <div className="product-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px' }}>
              {suggestedProducts.map(fp => (
                <div key={fp.id} className="product-card-wrapper">
                  <ProductCard 
                    product={fp}
                    onCardClick={() => {
                        navigate(`/product/${fp.id}`);
                        window.scrollTo(0, 0);
                    }}
                    isAdmin={false}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductDetails;
