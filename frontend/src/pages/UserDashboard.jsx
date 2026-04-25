import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import ProductCard from '../components/ProductCard';
import { getProducts } from '../api';

const UserDashboard = ({ token, user, onLogout }) => {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [priceRange, setPriceRange] = useState('all');
  const navigate = useNavigate();

  useEffect(() => {
    getProducts(token)
      .then((data) => {
        setProducts(data.products);
        setFilteredProducts(data.products);
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    let filtered = products.filter(product =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.description.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Price range filter
    if (priceRange !== 'all') {
      const [min, max] = priceRange.split('-').map(Number);
      filtered = filtered.filter(product => {
        if (max) return product.price >= min && product.price <= max;
        return product.price >= min;
      });
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'price-low':
          return a.price - b.price;
        case 'price-high':
          return b.price - a.price;
        case 'name':
        default:
          return a.name.localeCompare(b.name);
      }
    });

    setFilteredProducts(filtered);
  }, [products, searchTerm, sortBy, priceRange]);

  const handleAddCart = (product) => {
    const key = `cart_${user.id}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(key, JSON.stringify([...existing, { ...product, quantity: 1 }]));
  };

  const handleAddWishlist = (product) => {
    const key = `wishlist_${user.id}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(key, JSON.stringify([...existing, product]));
  };

  const handleCardClick = (product) => {
    const key = `recentlyViewed_${user.id}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    const filtered = existing.filter((item) => item.id !== product.id);
    localStorage.setItem(key, JSON.stringify([product, ...filtered].slice(0, 6)));
    navigate(`/product/${product.id}`);
  };

  const clearSearch = () => {
    setSearchTerm('');
    setSortBy('name');
    setPriceRange('all');
  };

  return (
    <div className="dashboard-shell">
      <Sidebar user={user} onLogout={onLogout} />
      <div className="main-view">
        <div className="content-area">
          <div className="dashboard-header">
            <h1>Welcome to VeggieKart</h1>
            <p>Browse fresh vegetables and shop in a smart, clean catalog.</p>
          </div>

          {/* Search and Filter Bar */}
          <section className="search-filter-section">
            <div className="search-bar">
              <input
                type="text"
                placeholder="Search vegetables..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
              <button className="search-clear" onClick={clearSearch}>
                Clear
              </button>
            </div>

            <div className="filter-controls">
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="name">Sort by Name</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
              </select>

              <select value={priceRange} onChange={(e) => setPriceRange(e.target.value)}>
                <option value="all">All Prices</option>
                <option value="0-50">Under ₹50</option>
                <option value="50-100">₹50 - ₹100</option>
                <option value="100-200">₹100 - ₹200</option>
                <option value="200">Above ₹200</option>
              </select>
            </div>
          </section>

          {/* Products Showcase */}
          <section className="products-showcase">
            <h2>
              Fresh Vegetables Available
              {filteredProducts.length !== products.length && (
                <span className="results-count">({filteredProducts.length} of {products.length})</span>
              )}
            </h2>
            <div className="product-grid customer-grid-equal">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onCardClick={handleCardClick}
                    onAddCart={handleAddCart}
                    onAddWishlist={handleAddWishlist}
                  />
                ))
              ) : (
                <div className="empty-message">
                  {searchTerm ? 'No vegetables match your search.' : 'No vegetables available'}
                  {searchTerm && (
                    <button className="secondary-button" onClick={clearSearch}>
                      Clear filters
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default UserDashboard;