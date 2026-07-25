import React, { useContext, useState } from 'react';
import { navigate } from '../../router';
import { ShopsContext } from '../../contexts/ShopsContext';
import { createOrder } from '../../services/shops.service';
import { useProfile } from '../../contexts/ProfileContext';
import './ShopsCart.css';

export default function ShopsCart() {
  const { cartItems, removeFromCart, updateQuantity, clearCart } = useContext(ShopsContext);
  const { profile } = useProfile();
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'cash'>('cash');
  const [notes, setNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState('');

  const subtotal = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const deliveryFee = subtotal > 0 ? 500 : 0;
  const discount = subtotal > 10000 ? Math.floor(subtotal * 0.05) : 0;
  const total = subtotal + deliveryFee - discount;

  // All items must be from the same shop (enforced by ShopsContext)
  const shopId = cartItems[0]?.shopId ?? '';

  async function handleCheckout() {
    if (!deliveryAddress.trim()) { setCheckoutError('Please enter a delivery address.'); return; }
    if (!profile) { setCheckoutError('You must be logged in to order.'); return; }
    if (!shopId) { setCheckoutError('Cart is empty.'); return; }
    setCheckoutError('');
    setIsProcessing(true);

    const { error, order } = await createOrder({
      customerId: profile.id,
      shopId,
      cartItems,
      deliveryAddress: deliveryAddress.trim(),
      paymentMethod,
      notes: notes.trim() || undefined,
    });

    setIsProcessing(false);

    if (error || !order) {
      setCheckoutError(error ?? 'Failed to place order. Try again.');
      return;
    }

    setOrderId(order.id);
    setOrderComplete(true);
    clearCart();
  }

  if (orderComplete) return (
    <div className="cart-success">
      <div className="success-card">
        <div className="success-icon">✅</div>
        <h2>Order Confirmed!</h2>
        <p>Your order has been placed and a driver will pick it up on their route.</p>
        {orderId && <p className="order-id">Order: <code>{orderId.slice(0, 8).toUpperCase()}</code></p>}
        <p className="order-details">Estimated delivery: 30–60 minutes</p>
        <button type="button" className="primary-btn" onClick={() => navigate('/customer/shops')}>
          Continue Shopping
        </button>
        <button type="button" className="secondary-btn" onClick={() => navigate('/customer')}>
          Back to Home
        </button>
      </div>
    </div>
  );

  if (cartItems.length === 0) return (
    <div className="cart-empty">
      <div className="empty-card">
        <div className="empty-icon">🛒</div>
        <h2>Your cart is empty</h2>
        <p>Add items from shops to get started</p>
        <button type="button" className="primary-btn" onClick={() => navigate('/customer/shops')}>
          Browse Shops
        </button>
      </div>
    </div>
  );

  return (
    <div className="shops-cart">
      <div className="cart-header">
        <button type="button" className="back-btn" onClick={() => navigate('/customer/shops')}>← Back</button>
        <h1>Your Cart</h1>
        <div className="header-spacer" />
      </div>

      <div className="cart-items-list">
        {cartItems.map(item => (
          <div key={item.productId} className="cart-item">
            <div className="item-info">
              <h4>{item.name}</h4>
              <p className="item-price">{(item.price * item.quantity).toLocaleString()} CFA</p>
              <p className="item-unit">{item.price.toLocaleString()} CFA each</p>
            </div>
            <div className="item-quantity">
              <button type="button" className="qty-btn" onClick={() => updateQuantity(item.productId, item.quantity - 1)}>−</button>
              <span>{item.quantity}</span>
              <button type="button" className="qty-btn" onClick={() => updateQuantity(item.productId, item.quantity + 1)}>+</button>
            </div>
            <button type="button" className="remove-btn" onClick={() => removeFromCart(item.productId)} title="Remove">🗑️</button>
          </div>
        ))}
      </div>

      <div className="pricing-section">
        <div className="price-row"><span>Subtotal</span><span>{subtotal.toLocaleString()} CFA</span></div>
        <div className="price-row"><span>Delivery</span><span>{deliveryFee.toLocaleString()} CFA</span></div>
        {discount > 0 && <div className="price-row discount"><span>Discount (5% over 10k)</span><span>−{discount.toLocaleString()} CFA</span></div>}
        <div className="price-row total"><span>Total</span><span>{total.toLocaleString()} CFA</span></div>
      </div>

      <div className="form-section">
        <label htmlFor="delivery-addr">Delivery Address</label>
        <input
          id="delivery-addr"
          type="text"
          placeholder="e.g. Bonamoussadi, rue 1234"
          value={deliveryAddress}
          onChange={e => setDeliveryAddress(e.target.value)}
          className="form-input"
        />
      </div>

      <div className="form-section">
        <label htmlFor="notes">Notes for driver (optional)</label>
        <input
          id="notes"
          type="text"
          placeholder="e.g. Call when arrived"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          className="form-input"
        />
      </div>

      <div className="form-section">
        <label>Payment Method</label>
        <div className="payment-options">
          <button
            type="button"
            className={`payment-option ${paymentMethod === 'wallet' ? 'selected' : ''}`}
            onClick={() => setPaymentMethod('wallet')}
          >
            <span className="payment-icon">💳</span>
            <span>Wallet</span>
            <span className="payment-option-sub">{(profile?.walletBalance ?? 0).toLocaleString()} CFA</span>
          </button>
          <button
            type="button"
            className={`payment-option ${paymentMethod === 'cash' ? 'selected' : ''}`}
            onClick={() => setPaymentMethod('cash')}
          >
            <span className="payment-icon">💵</span>
            <span>Cash on Delivery</span>
          </button>
        </div>
      </div>

      {checkoutError && <div className="form-error">{checkoutError}</div>}

      <div className="checkout-section">
        <button
          type="button"
          className="checkout-btn"
          onClick={handleCheckout}
          disabled={isProcessing || cartItems.length === 0}
        >
          {isProcessing ? '⏳ Placing order…' : `Order Now (${total.toLocaleString()} CFA)`}
        </button>
      </div>
    </div>
  );
}
