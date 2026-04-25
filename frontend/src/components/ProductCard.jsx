import { useState } from 'react';

const ProductCard = ({ product, onDelete, showDelete, onAddCart, onAddWishlist, onCardClick }) => {
  const [added, setAdded] = useState(false);

  const handleCardClick = () => {
    if (onCardClick) {
      onCardClick(product);
    }
  };

  const handleAddToCart = (event) => {
    event.stopPropagation();
    if (onAddCart) {
      onAddCart(product);
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  };

  const handleAddToWishlist = (event) => {
    event.stopPropagation();
    if (onAddWishlist) {
      onAddWishlist(product);
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  };

  const handleDelete = (event) => {
    event.stopPropagation();
    if (onDelete) {
      onDelete(product.id);
    }
  };

  return (
    <div
      className={`product-card ${onCardClick ? 'clickable-card' : ''}`}
      onClick={handleCardClick}
      role={onCardClick ? 'button' : undefined}
      tabIndex={onCardClick ? 0 : undefined}
    >
      <div className="product-image">
        <span>🥬</span>
      </div>
      <div>
        <h4>{product.name}</h4>
        <p>{product.description}</p>
      </div>
      <div className="product-meta">
        <span className="product-price">₹{product.price.toFixed(2)}</span>
        <span className="product-stock">{product.quantity} kgs available</span>
      </div>
      <div className="product-actions">
        {!showDelete && (
          <>
            <button className="main-button small-btn" onClick={handleAddToCart}>
              {added ? '✓ Added' : 'Add Cart'}
            </button>
            <button className="secondary-button small-btn" onClick={handleAddToWishlist}>
              ❤️ Wishlist
            </button>
          </>
        )}
        {showDelete && (
          <button className="danger-button" onClick={handleDelete}>
            Remove
          </button>
        )}
      </div>
    </div>
  );
};

export default ProductCard;
