import React, { useEffect, useRef, useState } from 'react';
import { navigate } from '../../router';
import { useProfile } from '../../contexts/ProfileContext';
import { Avatar } from '../../components/ui/Avatar';
import { StatusBadge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import {
  getShopProducts, addProduct, updateProduct, deleteProduct,
  getShopOrders, updateShopOrderStatus, subscribeToShopOrders, updateShop, uploadReadyProof,
  ShopOrder,
} from '../../services/shopOwner.service';
import { Product, ShopCategory, OrderRow } from '../../types/database.types';
import './ShopOwner.css';

type Tab = 'orders' | 'products' | 'settings';
const CATEGORIES: ShopCategory[] = ['Groceries', 'Pharmacy', 'Food', 'Stationery', 'Electronics'];

const NEXT_STEP: Partial<Record<OrderRow['status'], { next: OrderRow['status']; label: string }>> = {
  pending: { next: 'accepted', label: 'Accept Order' },
  accepted: { next: 'preparing', label: 'Start Preparing' },
  preparing: { next: 'ready', label: 'Mark Ready for Pickup' },
};
const ACTIVE_STATUSES: OrderRow['status'][] = ['pending', 'accepted', 'preparing', 'ready', 'assigned', 'in_delivery'];

export default function ShopOwner() {
  const { shopRecord, logout, refreshProfile } = useProfile();
  const [tab, setTab] = useState<Tab>('orders');
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingShop, setSavingShop] = useState(false);
  const [uploadingReadyId, setUploadingReadyId] = useState<string | null>(null);

  // Add product form
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pCategory, setPCategory] = useState('');
  const [pImage, setPImage] = useState('📦');
  const [addingProduct, setAddingProduct] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');

  // Settings form
  const [sName, setSName] = useState(shopRecord?.name ?? '');
  const [sCategory, setSCategory] = useState<ShopCategory>(shopRecord?.category ?? 'Groceries');
  const [sZone, setSZone] = useState(shopRecord?.zone ?? 'Zone 1');
  const [sClosing, setSClosing] = useState(shopRecord?.closingTime ?? '');

  const subRef = useRef<ReturnType<typeof subscribeToShopOrders> | null>(null);
  const shopId = shopRecord?.id;

  useEffect(() => {
    if (shopRecord) {
      setSName(shopRecord.name);
      setSCategory(shopRecord.category);
      setSZone(shopRecord.zone);
      setSClosing(shopRecord.closingTime ?? '');
    }
  }, [shopRecord]);

  async function loadOrders(id: string) {
    const { orders } = await getShopOrders(id);
    setOrders(orders);
  }

  async function loadProducts(id: string) {
    const { products } = await getShopProducts(id);
    setProducts(products);
  }

  useEffect(() => {
    if (!shopId) return;
    setLoading(true);
    Promise.all([loadOrders(shopId), loadProducts(shopId)]).finally(() => setLoading(false));
    subRef.current = subscribeToShopOrders(shopId, () => loadOrders(shopId));
    return () => { subRef.current?.unsubscribe(); };
  }, [shopId]);

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const advanceOrder = async (order: ShopOrder) => {
    const step = NEXT_STEP[order.status];
    if (!step || !shopId) return;
    setBusyId(order.id);
    await updateShopOrderStatus(order.id, step.next);
    await loadOrders(shopId);
    setBusyId(null);
  };

  const handleReadyPhoto = async (order: ShopOrder, file: File) => {
    if (!shopId) return;
    setUploadingReadyId(order.id);
    await uploadReadyProof(order.id, file);
    await loadOrders(shopId);
    setUploadingReadyId(null);
  };

  const cancelOrder = async (order: ShopOrder) => {
    if (!shopId) return;
    setBusyId(order.id);
    await updateShopOrderStatus(order.id, 'cancelled');
    await loadOrders(shopId);
    setBusyId(null);
  };

  const toggleShopOpen = async () => {
    if (!shopRecord) return;
    setSavingShop(true);
    await updateShop(shopRecord.id, { status: shopRecord.status === 'open' ? 'closed' : 'open' });
    await refreshProfile();
    setSavingShop(false);
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopId || !pName || !pPrice || !pCategory) return;
    setAddingProduct(true);
    await addProduct(shopId, { name: pName, price: Number(pPrice), category: pCategory, image: pImage || '📦' });
    await loadProducts(shopId);
    setPName(''); setPPrice(''); setPCategory(''); setPImage('📦');
    setAddingProduct(false);
  };

  const toggleAvailable = async (product: Product) => {
    if (!shopId) return;
    await updateProduct(product.id, { available: !product.available });
    await loadProducts(shopId);
  };

  const startEditPrice = (product: Product) => {
    setEditingId(product.id);
    setEditPrice(String(product.price));
  };

  const saveEditPrice = async (product: Product) => {
    if (!shopId || !editPrice) return;
    await updateProduct(product.id, { price: Number(editPrice) });
    setEditingId(null);
    await loadProducts(shopId);
  };

  const removeProduct = async (product: Product) => {
    if (!shopId) return;
    await deleteProduct(product.id);
    await loadProducts(shopId);
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopRecord) return;
    setSavingShop(true);
    await updateShop(shopRecord.id, { name: sName, category: sCategory, zone: sZone, closing_time: sClosing || undefined });
    await refreshProfile();
    setSavingShop(false);
  };

  if (!shopRecord) {
    return (
      <div className="shop-owner shop-owner-loading">
        <Spinner size="lg" />
      </div>
    );
  }

  if (shopRecord.status === 'suspended') {
    return (
      <div className="shop-owner shop-owner-pending">
        <div className="pending-card card">
          <div className="pending-icon">🚫</div>
          <h2>Shop Suspended</h2>
          <p>MotoRush has temporarily suspended <strong>{shopRecord.name}</strong>. Contact support to resolve this.</p>
          <button type="button" className="btn btn-ghost pending-logout" onClick={handleLogout}>🚪 Logout</button>
        </div>
      </div>
    );
  }

  const activeOrders = orders.filter(o => ACTIVE_STATUSES.includes(o.status));
  const pastOrders = orders.filter(o => !ACTIVE_STATUSES.includes(o.status));

  return (
    <div className="shop-owner">
      <div className="shop-owner-header">
        <div className="shop-owner-header-row">
          <Avatar name={shopRecord.name} size="md" />
          <div className="shop-owner-info">
            <div className="shop-owner-name">{shopRecord.name}</div>
            <div className="shop-owner-meta">
              <span>{shopRecord.category}</span>
              <span>· {shopRecord.zone}</span>
              <StatusBadge status={shopRecord.status} />
            </div>
          </div>
          <button
            type="button"
            className={`btn btn-sm ${shopRecord.status === 'open' ? 'btn-danger' : 'btn-accent'}`}
            onClick={toggleShopOpen}
            disabled={savingShop}
          >
            {savingShop ? <Spinner size="sm" white /> : shopRecord.status === 'open' ? 'Close Shop' : 'Open Shop'}
          </button>
        </div>
      </div>

      <div className="auth-tabs shop-owner-tabs">
        <button type="button" className={`auth-tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
          Orders {activeOrders.length > 0 && `(${activeOrders.length})`}
        </button>
        <button type="button" className={`auth-tab ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')}>
          Products ({products.length})
        </button>
        <button type="button" className={`auth-tab ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
          Settings
        </button>
      </div>

      {loading ? (
        <div className="shop-owner-loading-inline"><Spinner /></div>
      ) : (
        <div className="shop-owner-content">
          {tab === 'orders' && (
            <>
              {activeOrders.length === 0 ? (
                <EmptyState icon="📦" title="No active orders" description="New orders from customers will show up here in real time." />
              ) : (
                <div className="shop-order-list">
                  {activeOrders.map(o => {
                    const step = NEXT_STEP[o.status];
                    return (
                      <div key={o.id} className="card shop-order-card">
                        <div className="shop-order-card-top">
                          <StatusBadge status={o.status} />
                          <span className="shop-order-total">{o.total.toLocaleString()} FCFA</span>
                        </div>
                        <div className="shop-order-customer">{o.customerName ?? 'Customer'} {o.customerPhone && `· ${o.customerPhone}`}</div>
                        <div className="shop-order-items">
                          {o.items.map(i => (
                            <div key={i.id} className="shop-order-item">
                              <span>{i.quantity}× {i.name}</span>
                              <span>{(i.price * i.quantity).toLocaleString()} FCFA</span>
                            </div>
                          ))}
                        </div>
                        {o.notes && (
                          <div className="shop-order-notes">📝 {o.notes}</div>
                        )}
                        <div className="shop-order-address">📍 {o.deliveryAddress}</div>
                        {o.pickupPhotoUrl && (
                          <div className="shop-order-proof">
                            <span className="shop-order-proof-badge">✓</span>
                            Driver confirmed pickup with a photo
                          </div>
                        )}
                        {o.status === 'preparing' && (
                          <div className="shop-order-ready-gate">
                            {!o.readyPhotoUrl ? (
                              <label className="btn btn-secondary btn-sm shop-order-photo-btn">
                                {uploadingReadyId === o.id ? <Spinner size="sm" /> : '📷 Photograph handoff'}
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  hidden
                                  disabled={uploadingReadyId === o.id}
                                  onChange={e => { const f = e.target.files?.[0]; if (f) handleReadyPhoto(o, f); }}
                                />
                              </label>
                            ) : (
                              <div className="shop-order-proof">
                                <span className="shop-order-proof-badge">✓</span>
                                Handoff photographed
                              </div>
                            )}
                          </div>
                        )}
                        <div className="shop-order-actions">
                          {step && (o.status !== 'preparing' || o.readyPhotoUrl) && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === o.id}
                              onClick={() => advanceOrder(o)}
                            >
                              {busyId === o.id ? <Spinner size="sm" white /> : step.label}
                            </button>
                          )}
                          {(o.status === 'pending' || o.status === 'accepted') && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={busyId === o.id}
                              onClick={() => cancelOrder(o)}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {pastOrders.length > 0 && (
                <details className="shop-order-history">
                  <summary>Order history ({pastOrders.length})</summary>
                  <div className="shop-order-list">
                    {pastOrders.slice(0, 20).map(o => (
                      <div key={o.id} className="card shop-order-card shop-order-card-muted">
                        <div className="shop-order-card-top">
                          <StatusBadge status={o.status} />
                          <span className="shop-order-total">{o.total.toLocaleString()} FCFA</span>
                        </div>
                        <div className="shop-order-customer">{o.customerName ?? 'Customer'}</div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </>
          )}

          {tab === 'products' && (
            <>
              <form className="card shop-add-product" onSubmit={handleAddProduct}>
                <h3 className="shop-section-title">Add a product</h3>
                <div className="auth-row">
                  <div className="auth-field">
                    <label htmlFor="p-name">Name</label>
                    <input id="p-name" className="input-field" value={pName} onChange={e => setPName(e.target.value)} placeholder="Rice (2kg)" required />
                  </div>
                  <div className="auth-field">
                    <label htmlFor="p-price">Price (FCFA)</label>
                    <input id="p-price" type="number" min="0" className="input-field" value={pPrice} onChange={e => setPPrice(e.target.value)} placeholder="3500" required />
                  </div>
                </div>
                <div className="auth-row">
                  <div className="auth-field">
                    <label htmlFor="p-category">Category</label>
                    <input id="p-category" className="input-field" value={pCategory} onChange={e => setPCategory(e.target.value)} placeholder="Staples" required />
                  </div>
                  <div className="auth-field">
                    <label htmlFor="p-image">Emoji</label>
                    <input id="p-image" className="input-field" value={pImage} onChange={e => setPImage(e.target.value)} placeholder="🍚" maxLength={4} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary btn-full" disabled={addingProduct}>
                  {addingProduct ? <Spinner size="sm" white /> : '+ Add Product'}
                </button>
              </form>

              {products.length === 0 ? (
                <EmptyState icon="🛍️" title="No products yet" description="Add your first product above to start selling." />
              ) : (
                <div className="shop-product-grid">
                  {products.map(p => (
                    <div key={p.id} className={`card shop-product-card ${!p.available ? 'shop-product-unavailable' : ''}`}>
                      <div className="shop-product-emoji">{p.image}</div>
                      <div className="shop-product-name">{p.name}</div>
                      <div className="shop-product-category">{p.category}</div>
                      {editingId === p.id ? (
                        <div className="shop-product-edit-price">
                          <input
                            type="number"
                            min="0"
                            className="input-field"
                            value={editPrice}
                            onChange={e => setEditPrice(e.target.value)}
                          />
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEditPrice(p)}>Save</button>
                        </div>
                      ) : (
                        <button type="button" className="shop-product-price" onClick={() => startEditPrice(p)}>
                          {p.price.toLocaleString()} FCFA ✎
                        </button>
                      )}
                      <div className="shop-product-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleAvailable(p)}>
                          {p.available ? 'Mark Unavailable' : 'Mark Available'}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeProduct(p)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'settings' && (
            <form className="card shop-settings-form" onSubmit={saveSettings}>
              <h3 className="shop-section-title">Shop details</h3>
              <div className="auth-field">
                <label htmlFor="s-name">Shop Name</label>
                <input id="s-name" className="input-field" value={sName} onChange={e => setSName(e.target.value)} required />
              </div>
              <div className="auth-row">
                <div className="auth-field">
                  <label htmlFor="s-category">Category</label>
                  <select id="s-category" className="input-field" value={sCategory} onChange={e => setSCategory(e.target.value as ShopCategory)}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="auth-field">
                  <label htmlFor="s-zone">Zone</label>
                  <input id="s-zone" className="input-field" value={sZone} onChange={e => setSZone(e.target.value)} />
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="s-closing">Closing Time</label>
                <input id="s-closing" type="time" className="input-field" value={sClosing} onChange={e => setSClosing(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={savingShop}>
                {savingShop ? <Spinner size="sm" white /> : 'Save Changes'}
              </button>
            </form>
          )}
        </div>
      )}

      <div className="shop-owner-logout-row">
        <button type="button" className="btn btn-ghost" onClick={handleLogout}>🚪 Logout</button>
      </div>
    </div>
  );
}
