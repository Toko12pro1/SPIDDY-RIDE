import React, { useState, useContext, useEffect } from 'react';
import { navigate } from '../../router';
import { ShopsContext } from '../../contexts/ShopsContext';
import { getShopById } from '../../services/shops.service';
import { Shop, Product } from '../../types/database.types';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import './ShopDetail.css';

interface Props { shopId?: string; }

export default function ShopDetail({ shopId }: Props) {
  const { cartItems, addToCart } = useContext(ShopsContext);
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!shopId) { setNotFound(true); setLoading(false); return; }
    getShopById(shopId).then(({ shop: dbShop, error }) => {
      if (error || !dbShop) {
        setNotFound(true);
      } else {
        setShop(dbShop);
      }
      setLoading(false);
    });
  }, [shopId]);

  if (loading) {
    return (
      <div className="shop-detail">
        <div className="shop-detail-header">
          <button type="button" className="back-btn" onClick={() => navigate('/customer/shops')}>← Back</button>
          <div className="shop-title">Loading…</div>
          <div className="header-spacer" />
        </div>
        <div className="shop-loading">
          <Spinner size="lg" />
        </div>
      </div>
    );
  }

  if (notFound || !shop) {
    return (
      <div className="shop-detail error">
        <EmptyState
          icon="🏪"
          title="Shop not found"
          description="This shop may have been removed or is unavailable."
          action={{ label: '← Back to shops', onClick: () => navigate('/customer/shops') }}
        />
      </div>
    );
  }

  const products = shop.products ?? [];
  const categories = [...new Set(products.map(p => p.category))];
  const activeCategory = selectedCategory ?? categories[0] ?? null;
  const filtered = activeCategory ? products.filter(p => p.category === activeCategory) : products;

  const handleAdd = (product: Product) => {
    const qty = quantities[product.id] ?? 0;
    if (qty <= 0) return;
    addToCart({ productId: product.id, shopId: shop.id, name: product.name, price: product.price, quantity: qty });
    setQuantities(prev => ({ ...prev, [product.id]: 0 }));
  };

  const totalItems = cartItems.reduce((s, i) => s + i.quantity, 0);
  const totalPrice = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <div className="shop-detail">
      <div className="shop-detail-header">
        <button type="button" className="back-btn" onClick={() => navigate('/customer/shops')}>← Back</button>
        <div className="shop-title">{shop.name}</div>
        <div className="header-spacer" />
      </div>

      <div className="shop-header-card">
        <div className="shop-header-logo">{shop.logo}</div>
        <div className="shop-header-info">
          <h2>{shop.name}</h2>
          <p className="shop-category-large">{shop.category}</p>
          <div className="shop-details-meta">
            {shop.distance && <span>{shop.distance}</span>}
            <span>·</span>
            <span>{shop.zone}</span>
            <span>·</span>
            <span>⭐ {Number(shop.rating).toFixed(1)}</span>
          </div>
          <div className="shop-status-large">
            {shop.status === 'open'
              ? <span className="status-open">Open{shop.closingTime ? ` until ${shop.closingTime}` : ''}</span>
              : <span className="status-closed">Closed</span>}
          </div>
        </div>
      </div>

      {categories.length > 1 && (
        <div className="category-tabs">
          {categories.map(cat => (
            <button
              type="button"
              key={cat}
              className={`tab ${activeCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon="📦" title="No products" description="This shop has no available products in this category." />
      ) : (
        <div className="products-list">
          {filtered.map(product => (
            <div key={product.id} className="product-card">
              <div className="product-image">{product.image}</div>
              <div className="product-info">
                <h3>{product.name}</h3>
                {product.description && <p className="product-description">{product.description}</p>}
                <div className="product-price">{product.price.toLocaleString()} CFA</div>
              </div>
              <div className="product-actions">
                <div className="quantity-control">
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => setQuantities(p => ({ ...p, [product.id]: Math.max(0, (p[product.id] ?? 0) - 1) }))}
                  >−</button>
                  <span className="qty-display">{quantities[product.id] ?? 0}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => setQuantities(p => ({ ...p, [product.id]: (p[product.id] ?? 0) + 1 }))}
                  >+</button>
                </div>
                <button
                  type="button"
                  className="add-btn"
                  onClick={() => handleAdd(product)}
                  disabled={(quantities[product.id] ?? 0) === 0}
                >
                  Add
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalItems > 0 && (
        <div className="cart-preview-sticky">
          <div className="cart-preview-info">
            <span>{totalItems} items</span>
            <span>·</span>
            <span className="cart-total">{totalPrice.toLocaleString()} CFA</span>
          </div>
          <button type="button" className="view-cart-btn" onClick={() => navigate('/customer/shops/cart')}>
            View Cart →
          </button>
        </div>
      )}
    </div>
  );
}
