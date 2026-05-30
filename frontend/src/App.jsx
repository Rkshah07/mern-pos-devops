import React, { useState, useEffect } from 'react';

// API endpoints
const BACKEND_URL = ''; // using Vite dev proxy '/api' or absolute
const API_PRODUCTS = '/api/products';
const API_TRANSACTIONS = '/api/transactions';
const API_FORECAST = '/api/forecast';

export default function App() {
  const [activeTab, setActiveTab] = useState('pos'); // pos, inventory, analytics
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [checkoutStatus, setCheckoutStatus] = useState('');
  const [aiRecommendation, setAiRecommendation] = useState(null);

  // Service Status States
  const [backendAlive, setBackendAlive] = useState(true);
  const [aiServiceAlive, setAiServiceAlive] = useState(false);

  // Inventory Modal Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '', sku: '', price: 0, category: 'Beverages', stock: 10
  });

  // Analytics/AI State
  const [salesHistory, setSalesHistory] = useState([]);
  const [aiForecast, setAiForecast] = useState([]);
  const [aiSource, setAiSource] = useState('none');
  const [isForecasting, setIsForecasting] = useState(false);

  // Search Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Load data
  useEffect(() => {
    fetchProducts();
    fetchHistory();
    checkHealth();
  }, []);

  // Recalculate AI recommendation whenever cart items change
  useEffect(() => {
    if (cart.length > 0) {
      getRecommendation();
    } else {
      setAiRecommendation(null);
    }
  }, [cart]);

  const checkHealth = async () => {
    try {
      const bRes = await fetch('/healthz').catch(() => null);
      setBackendAlive(bRes && bRes.ok);
    } catch (e) {
      setBackendAlive(false);
    }

    try {
      // Direct call to check AI service
      const aiRes = await fetch('http://localhost:8000/healthz').catch(() => null);
      setAiServiceAlive(aiRes && aiRes.ok);
    } catch (e) {
      setAiServiceAlive(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch(API_PRODUCTS);
      const data = await res.json();
      setProducts(data);
    } catch (err) {
      console.error('Error fetching products:', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_TRANSACTIONS}/history`);
      const data = await res.json();
      setSalesHistory(data);
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  const getRecommendation = async () => {
    try {
      // Attempt Python AI service call
      const res = await fetch('http://localhost:8000/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cart })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.recommendations && data.recommendations.length > 0) {
          setAiRecommendation(data.recommendations[0]);
          setAiServiceAlive(true);
        }
      } else {
        // Simple client side recommendation fallback
        runLocalRecommendation();
      }
    } catch (err) {
      runLocalRecommendation();
    }
  };

  const runLocalRecommendation = () => {
    const cats = cart.map(i => i.category.toLowerCase());
    if (cats.includes('beverages')) {
      setAiRecommendation({
        name: 'Croissant (Butter)',
        sku: 'BAKE-CRO-04',
        price: 3.50,
        category: 'Food',
        reason: 'Client-side pick: Coffee partner'
      });
    } else {
      setAiRecommendation({
        name: 'Organic Espresso Beans',
        sku: 'ESP-ORG-01',
        price: 14.99,
        category: 'Beverages',
        reason: 'Staff Pick: Premium Roast'
      });
    }
  };

  const triggerForecast = async () => {
    setIsForecasting(true);
    try {
      const res = await fetch(API_FORECAST, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ history: salesHistory })
      });
      const data = await res.json();
      setAiForecast(data.predictions);
      setAiSource(data.source);
      if (data.source === 'ai-microservice') {
        setAiServiceAlive(true);
      }
    } catch (err) {
      console.error('Forecasting error:', err);
    } finally {
      setIsForecasting(false);
    }
  };

  // Cart operations
  const addToCart = (product) => {
    if (product.stock <= 0) return;
    const existing = cart.find(i => i._id === product._id);
    if (existing) {
      if (existing.quantity >= product.stock) return;
      setCart(cart.map(i => i._id === product._id ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
  };

  const addRecommendationToCart = () => {
    if (!aiRecommendation) return;
    // Check if item is already in products lists
    const realProd = products.find(p => p.sku === aiRecommendation.sku);
    if (realProd) {
      addToCart(realProd);
    } else {
      // Add fake/mock product object
      const mockProd = {
        _id: 'mockid_rec',
        name: aiRecommendation.name,
        sku: aiRecommendation.sku,
        price: aiRecommendation.price,
        category: aiRecommendation.category,
        stock: 10
      };
      addToCart(mockProd);
    }
    setAiRecommendation(null);
  };

  const updateCartQty = (id, delta) => {
    const updated = cart.map(item => {
      if (item._id === id) {
        const newQty = item.quantity + delta;
        // Lookup stock limit
        const limitObj = products.find(p => p._id === id);
        const limit = limitObj ? limitObj.stock : 10;
        if (newQty <= 0) return null;
        if (newQty > limit) return item;
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(Boolean);
    setCart(updated);
  };

  const getSubtotal = () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const getTax = () => getSubtotal() * 0.08;
  const getTotal = () => getSubtotal() + getTax();

  // Checkout transaction
  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setCheckoutStatus('Processing...');
    
    const txnData = {
      items: cart.map(i => ({
        productId: i._id,
        name: i.name,
        sku: i.sku,
        quantity: i.quantity,
        price: i.price,
        category: i.category
      })),
      subtotal: parseFloat(getSubtotal().toFixed(2)),
      tax: parseFloat(getTax().toFixed(2)),
      total: parseFloat(getTotal().toFixed(2)),
      paymentMethod
    };

    try {
      const res = await fetch(API_TRANSACTIONS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(txnData)
      });
      if (res.ok) {
        setCheckoutStatus('Success!');
        setCart([]);
        fetchProducts(); // refresh stock
        fetchHistory(); // refresh graph data
        setTimeout(() => setCheckoutStatus(''), 2000);
      } else {
        setCheckoutStatus('Failed checkout');
        setTimeout(() => setCheckoutStatus(''), 2000);
      }
    } catch (err) {
      setCheckoutStatus('Failed checkout (Offline)');
      setTimeout(() => setCheckoutStatus(''), 2000);
    }
  };

  // Add Product form handler
  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(API_PRODUCTS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProduct)
      });
      if (res.ok) {
        setShowAddModal(false);
        fetchProducts();
        setNewProduct({ name: '', sku: '', price: 0, category: 'Beverages', stock: 10 });
      }
    } catch (err) {
      console.error('Error creating product:', err);
    }
  };

  // Filter lists
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          p.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Calculate high value for SVG graph axis
  const maxSaleValue = Math.max(
    ...salesHistory.map(h => h.sales),
    ...aiForecast.map(f => f.sales),
    100
  );

  return (
    <div className="app-container">
      {/* Sidebar Nav */}
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">⚡</span>
          <span className="brand-name">NexPOS AI</span>
        </div>

        <ul className="nav-links">
          <li>
            <div 
              className={`nav-item ${activeTab === 'pos' ? 'active' : ''}`}
              onClick={() => setActiveTab('pos')}
            >
              🛒 POS Terminal
            </div>
          </li>
          <li>
            <div 
              className={`nav-item ${activeTab === 'inventory' ? 'active' : ''}`}
              onClick={() => setActiveTab('inventory')}
            >
              📦 Inventory
            </div>
          </li>
          <li>
            <div 
              className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setActiveTab('analytics')}
            >
              📈 AI Analytics
            </div>
          </li>
        </ul>

        <div className="sidebar-footer">
          <div className="service-status">
            <span className={`status-dot ${backendAlive ? '' : 'warning'}`}></span>
            Backend: {backendAlive ? 'Active' : 'Offline'}
          </div>
          <div className="service-status">
            <span className={`status-dot ${aiServiceAlive ? '' : 'warning'}`}></span>
            AI Engine: {aiServiceAlive ? 'Connected' : 'Disconnected'}
          </div>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="main-content">
        <header className="page-header">
          <div className="page-title">
            <h2>
              {activeTab === 'pos' && 'Point of Sale'}
              {activeTab === 'inventory' && 'Inventory Management'}
              {activeTab === 'analytics' && 'Sales Forecasting & AI Analytics'}
            </h2>
            <p>
              {activeTab === 'pos' && 'Search items and register customer purchases.'}
              {activeTab === 'inventory' && 'Update items price, stock, and add new products.'}
              {activeTab === 'analytics' && 'Analyze historical sales and run predictive AI models.'}
            </p>
          </div>
          <div className="header-date">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </header>

        {/* Global Statistics strip */}
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-info">
              <p>Total Products</p>
              <div className="stat-value">{products.length}</div>
            </div>
            <div className="stat-icon">📦</div>
          </div>
          <div className="stat-card purple">
            <div className="stat-info">
              <p>Stock Health</p>
              <div className="stat-value">
                {products.filter(p => p.stock < 10).length} <span style={{fontSize:'12px', color:'var(--color-orange)'}}>Low</span>
              </div>
            </div>
            <div className="stat-icon">⚠️</div>
          </div>
          <div className="stat-card green">
            <div className="stat-info">
              <p>Recent Forecasts</p>
              <div className="stat-value">{aiForecast.length > 0 ? 'Extrapolated' : 'Idle'}</div>
            </div>
            <div className="stat-icon">🔮</div>
          </div>
        </section>

        {/* TAB content: POS */}
        {activeTab === 'pos' && (
          <div className="pos-layout">
            <div className="pos-products">
              <div className="search-filter-bar">
                <input 
                  type="text" 
                  className="search-input" 
                  placeholder="Search products by name or SKU..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <select 
                  className="category-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="All">All Categories</option>
                  <option value="Beverages">Beverages</option>
                  <option value="Food">Food</option>
                  <option value="Ingredients">Ingredients</option>
                  <option value="Merchandise">Merchandise</option>
                </select>
              </div>

              <div className="products-grid">
                {filteredProducts.map(product => {
                  const isOutOfStock = product.stock <= 0;
                  return (
                    <div 
                      key={product._id} 
                      className={`product-card ${isOutOfStock ? 'out-of-stock' : ''}`}
                      onClick={() => !isOutOfStock && addToCart(product)}
                    >
                      <div className="product-img-placeholder">
                        {product.category === 'Beverages' && '☕'}
                        {product.category === 'Food' && '🥐'}
                        {product.category === 'Ingredients' && '🥛'}
                        {product.category === 'Merchandise' && '✨'}
                      </div>
                      <div className="product-details">
                        <div className="product-name">{product.name}</div>
                        <div className="product-sku">{product.sku}</div>
                        <div className="product-price-row">
                          <span className="product-price">${product.price.toFixed(2)}</span>
                          <span className={`product-stock ${product.stock === 0 ? 'empty' : product.stock < 10 ? 'low' : ''}`}>
                            {product.stock} left
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cart Panel */}
            <div className="cart-pane">
              <div className="cart-header">
                <h3>Shopping Cart</h3>
                <span>{cart.reduce((sum, i) => sum + i.quantity, 0)} items</span>
              </div>

              <div className="cart-items">
                {cart.length === 0 ? (
                  <div style={{color:'var(--text-secondary)', textAlign:'center', marginTop:'40px'}}>
                    Cart is empty. Click products on the left to add items.
                  </div>
                ) : (
                  cart.map(item => (
                    <div key={item._id} className="cart-item">
                      <div className="cart-item-info">
                        <div className="cart-item-name">{item.name}</div>
                        <div className="cart-item-price">${(item.price * item.quantity).toFixed(2)}</div>
                      </div>
                      <div className="cart-item-qty">
                        <button className="qty-btn" onClick={() => updateCartQty(item._id, -1)}>-</button>
                        <span className="qty-val">{item.quantity}</span>
                        <button className="qty-btn" onClick={() => updateCartQty(item._id, 1)}>+</button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* AI recommendation block */}
              {aiRecommendation && (
                <div className="ai-recommendation-box">
                  <div className="ai-recommendation-title">
                    <span>🔮 NexAI Recommends:</span>
                  </div>
                  <div className="ai-recommendation-item">
                    <span>{aiRecommendation.name} (+${aiRecommendation.price})</span>
                    <span className="ai-recommendation-add" onClick={addRecommendationToCart}>
                      Add
                    </span>
                  </div>
                </div>
              )}

              <div className="cart-summary">
                <div className="summary-row">
                  <span>Subtotal</span>
                  <span>${getSubtotal().toFixed(2)}</span>
                </div>
                <div className="summary-row">
                  <span>Taxes (8%)</span>
                  <span>${getTax().toFixed(2)}</span>
                </div>
                <div className="summary-row total">
                  <span>Total</span>
                  <span>${getTotal().toFixed(2)}</span>
                </div>
              </div>

              <div className="payment-methods">
                <button 
                  className={`pay-btn ${paymentMethod === 'CASH' ? 'active' : ''}`}
                  onClick={() => setPaymentMethod('CASH')}
                >
                  💵 Cash
                </button>
                <button 
                  className={`pay-btn ${paymentMethod === 'CARD' ? 'active' : ''}`}
                  onClick={() => setPaymentMethod('CARD')}
                >
                  💳 Card
                </button>
                <button 
                  className={`pay-btn ${paymentMethod === 'MOBILE' ? 'active' : ''}`}
                  onClick={() => setPaymentMethod('MOBILE')}
                >
                  📱 Mobile
                </button>
              </div>

              <button 
                className="checkout-btn" 
                disabled={cart.length === 0}
                onClick={handleCheckout}
              >
                {checkoutStatus || 'Complete Checkout'}
              </button>
            </div>
          </div>
        )}

        {/* TAB content: Inventory */}
        {activeTab === 'inventory' && (
          <div className="inventory-container">
            <div className="inventory-actions">
              <h3>Stored Products</h3>
              <button className="primary-btn" onClick={() => setShowAddModal(true)}>
                + New Product
              </button>
            </div>

            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product Name</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Current Stock</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map(p => (
                    <tr key={p._id}>
                      <td style={{fontWeight:'600'}}>{p.name}</td>
                      <td style={{color:'var(--text-secondary)'}}>{p.sku}</td>
                      <td>{p.category}</td>
                      <td style={{color:'var(--color-accent)', fontWeight:'700'}}>${p.price.toFixed(2)}</td>
                      <td>
                        <span className={`product-stock ${p.stock === 0 ? 'empty' : p.stock < 10 ? 'low' : ''}`}>
                          {p.stock} units
                        </span>
                      </td>
                      <td>
                        <button 
                          className="qty-btn" 
                          style={{display:'inline-block', width:'auto', padding:'2px 8px'}}
                          onClick={() => {
                            const newStock = prompt('Enter new stock level:', p.stock);
                            if (newStock !== null) {
                              fetch(`${API_PRODUCTS}/${p._id}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ stock: parseInt(newStock) })
                              }).then(fetchProducts);
                            }
                          }}
                        >
                          ✏️ Stock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB content: Analytics */}
        {activeTab === 'analytics' && (
          <div className="analytics-layout">
            <div className="chart-card">
              <div className="chart-header">
                <div>
                  <h3>Sales Extrapolator Dashboard</h3>
                  <p style={{color:'var(--text-secondary)', fontSize:'12px'}}>
                    Historical daily revenue (last 15 days) and AI Forecast (next 7 days, striped purple).
                  </p>
                </div>
                <button 
                  className="primary-btn pulse"
                  onClick={triggerForecast}
                  disabled={isForecasting || salesHistory.length === 0}
                >
                  {isForecasting ? 'Running AI Engine...' : '🔮 Run AI Forecast'}
                </button>
              </div>

              {salesHistory.length === 0 ? (
                <div style={{textAlign:'center', padding:'60px 0', color:'var(--text-secondary)'}}>
                  No sales history available to forecast. Complete some checkouts first.
                </div>
              ) : (
                <div>
                  {/* CSS SVG Visual Chart */}
                  <div className="chart-container">
                    <div className="chart-axis-y">
                      <span>${Math.round(maxSaleValue)}</span>
                      <span>${Math.round(maxSaleValue / 2)}</span>
                      <span>$0</span>
                    </div>

                    {/* Plot last 15 days of historical data */}
                    {salesHistory.slice(-15).map((h, index) => {
                      const percentage = (h.sales / maxSaleValue) * 100;
                      return (
                        <div key={`hist-${index}`} className="chart-bar-wrapper">
                          <div 
                            className="chart-bar" 
                            style={{ height: `${Math.max(8, percentage)}%` }}
                          >
                            <div className="chart-tooltip">
                              Date: {h.date}<br/>Sales: ${h.sales}
                            </div>
                          </div>
                          <div className="chart-label">{h.date.split('-')[2]}</div>
                        </div>
                      );
                    })}

                    {/* Plot predicted forecasting data */}
                    {aiForecast.map((f, index) => {
                      const percentage = (f.sales / maxSaleValue) * 100;
                      return (
                        <div key={`fore-${index}`} className="chart-bar-wrapper">
                          <div 
                            className="chart-bar predicted" 
                            style={{ height: `${Math.max(8, percentage)}%` }}
                          >
                            <div className="chart-tooltip">
                              🔮 Forecast Date: {f.date}<br/>Pred Sales: ${f.sales}<br/>Conf: {f.confidence}%
                            </div>
                          </div>
                          <div className="chart-label" style={{color:'var(--color-purple)'}}>
                            +{index + 1}d
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{marginTop:'12px', display:'flex', gap:'20px', fontSize:'12px', color:'var(--text-secondary)'}}>
                    <span style={{display:'flex', alignItems:'center', gap:'6px'}}>
                      <span style={{width:'12px', height:'12px', backgroundColor:'var(--color-accent)', borderRadius:'2px'}}></span> 
                      Historical Daily Sales
                    </span>
                    <span style={{display:'flex', alignItems:'center', gap:'6px'}}>
                      <span style={{width:'12px', height:'12px', backgroundColor:'var(--color-purple)', borderRadius:'2px'}}></span> 
                      AI ML Prediction (Source: {aiSource})
                    </span>
                  </div>
                </div>
              )}
            </div>

            {aiForecast.length > 0 && (
              <div className="forecast-stats-box">
                <h4>🔮 Forecaster Confidence Report</h4>
                <div className="forecast-list">
                  {aiForecast.map((f, i) => (
                    <div className="forecast-item" key={`report-${i}`}>
                      <div>
                        <span className="forecast-date">{new Date(f.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                      </div>
                      <div>
                        Predicted Volume: <span className="forecast-val">${f.sales}</span>
                      </div>
                      <div>
                        <span className="forecast-conf">Engine Confidence: {f.confidence}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Add Product Modal Form */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Create Product</h3>
            </div>
            <form onSubmit={handleAddProduct}>
              <div className="form-group">
                <label>Product Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>SKU</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  value={newProduct.sku}
                  onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select 
                  className="form-control"
                  value={newProduct.category}
                  onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                >
                  <option value="Beverages">Beverages</option>
                  <option value="Food">Food</option>
                  <option value="Ingredients">Ingredients</option>
                  <option value="Merchandise">Merchandise</option>
                </select>
              </div>
              <div className="form-group" style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px'}}>
                <div>
                  <label>Price ($)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="form-control" 
                    required 
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: parseFloat(e.target.value) })}
                  />
                </div>
                <div>
                  <label>Initial Stock</label>
                  <input 
                    type="number" 
                    className="form-control" 
                    required 
                    value={newProduct.stock}
                    onChange={(e) => setNewProduct({ ...newProduct, stock: parseInt(e.target.value) })}
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="cancel-btn" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn">
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
