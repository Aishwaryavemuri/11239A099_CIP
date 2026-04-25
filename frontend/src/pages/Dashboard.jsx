import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import ProductCard from '../components/ProductCard';
import PriceTrendsChart from '../components/PriceTrendsChart';
import { getProducts, getPriceHistory } from '../api';

const AdminDashboard = ({ token, user, onLogout }) => {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [priceHistory, setPriceHistory] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [priceRange, setPriceRange] = useState('all');
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    loadProducts();
  }, [token]);

  const loadProducts = async () => {
    try {
      const data = await getProducts(token);
      setProducts(data.products);
      setFilteredProducts(data.products);
      
      const historyData = await getPriceHistory(token);
      setPriceHistory(historyData.history || []);
    } catch (err) {
      console.log('Load error:', err);
    }
  };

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

  const isTrendPage = location.pathname.includes('/dashboard/trends');

  return (
    <div className="dashboard-shell">
      <Sidebar user={user} onLogout={onLogout} isAdmin={true} onProductsUpdated={loadProducts} />
      <div className="dashboard-main">
        {!isTrendPage && (
          <>
            <section className="search-filter-section">
              <div className="search-bar">
                <input
                  type="text"
                  placeholder="Search products..."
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

            <div className="product-browser-section">
              <h2>Inventory Products</h2>
              <div className="product-grid customer-grid-equal">
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product) => (
                    <div key={product.id} className="product-card-wrapper">
                      <ProductCard 
                        product={product} 
                        onAddCart={() => {}} 
                        onAddWishlist={() => {}} 
                        onCardClick={() => handleCardClick(product)}
                        isAdmin={true}
                      />
                    </div>
                  ))
                ) : (
                  <p className="no-results">No products found</p>
                )}
              </div>
            </div>
          </>
        )}

        {isTrendPage && (
          <div className="price-trends-section">
            <PriceTrendsChart priceHistory={priceHistory} />
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
