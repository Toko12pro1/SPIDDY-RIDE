import React, { useState, useContext, useEffect } from 'react';
import { navigate } from '../../router';
import { ShopsContext } from '../../contexts/ShopsContext';
import { getShops } from '../../services/shops.service';
import { Shop, ShopCategory } from '../../types/database.types';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import './ShopsHome.css';

const CATEGORIES: ShopCategory[] = ['Food', 'Groceries', 'Pharmacy', 'Stationery', 'Electronics'];

export default function ShopsHome() {
  const { cartItems } = useContext(ShopsContext);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ShopCategory | 'all'>('all');

  useEffect(() => {
    getShops().then(({ shops: dbShops }) => {
      setShops(dbShops ?? []);
      setLoading(false);
    });
  }, []);

  const filtered = shops.filter(shop => {
    const matchSearch =
      shop.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      shop.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCat = selectedCategory === 'all' || shop.category === selectedCategory;
    return matchSearch && matchCat;
  });

  const totalItems = cartItems.reduce((s, i) => s + i.quantity, 0);
  const totalPrice = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <div className="shops-home">
      <div className="shops-header">
        <button type="button" className="back-btn" onClick={() => navigate('/customer')}>← Back</button>
        <h1>Shop Market</h1>
        <div className="header-spacer" />
      </div>

      <div className="search-container">
        <input
          type="text"
          className="search-bar"
          placeholder="🔍 Search shops or products…"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          aria-label="Search shops"
        />
      </div>

      <div className="category-filters">
        <button
          type="button"
          className={`category-btn ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          All
        </button>
        {CATEGORIES.map(cat => (
          <button
            type="button"
            key={cat}
            className={`category-btn ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="shops-loading"><Spinner size="md" /> Loading shops…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={searchTerm ? '🔍' : '🏪'}
          title={searchTerm ? 'No shops found' : 'No shops yet'}
          description={
            searchTerm
              ? `No shops match "${searchTerm}". Try a different search.`
              : 'Shops will appear here once they are added to the platform.'
          }
          action={searchTerm ? { label: 'Clear search', onClick: () => setSearchTerm('') } : undefined}
        />
      ) : (
        <div className="shops-list">
          {filtered.map(shop => (
            <button
              type="button"
              key={shop.id}
              className="shop-card"
              onClick={() => navigate(`/customer/shops/${shop.id}`)}
            >
              <div className="shop-logo">{shop.logo}</div>
              <div className="shop-info">
                <div className="shop-name">{shop.name}</div>
                <div className="shop-category">{shop.category}</div>
                {shop.distance && <div className="shop-meta">{shop.distance} · {shop.zone}</div>}
                <div className="shop-status">
                  {shop.status === 'open'
                    ? <span className="status-open">✓ Open{shop.closingTime ? ` until ${shop.closingTime}` : ''}</span>
                    : <span className="status-closed">✕ Closed</span>}
                </div>
              </div>
              <div className="shop-rating">⭐ {Number(shop.rating).toFixed(1)}</div>
            </button>
          ))}
        </div>
      )}

      {totalItems > 0 && (
        <button type="button" className="floating-cart" onClick={() => navigate('/customer/shops/cart')}>
          <span className="cart-icon">🛒</span>
          <span className="cart-items">{totalItems}</span>
          <span>{totalPrice.toLocaleString()} CFA</span>
        </button>
      )}
    </div>
  );
}
