import React, { useState } from 'react';
import { navigate } from '../../router';
import { signIn, signUpCustomer, signUpDriver, signUpShop, resetPassword } from '../../services/auth.service';
import { ShopCategory } from '../../types/database.types';
import { Spinner } from '../../components/ui/Spinner';
import './Login.css';

type View = 'login' | 'signup-customer' | 'signup-driver' | 'signup-shop' | 'forgot';

const SHOP_CATEGORIES: ShopCategory[] = ['Groceries', 'Pharmacy', 'Food', 'Stationery', 'Electronics'];

export default function Login() {
  const [view, setView] = useState<View>('login');

  // Login
  const [loginEmail, setLoginEmail]       = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError]       = useState('');
  const [loginLoading, setLoginLoading]   = useState(false);

  // Customer signup
  const [cuName, setCuName]             = useState('');
  const [cuEmail, setCuEmail]           = useState('');
  const [cuPhone, setCuPhone]           = useState('');
  const [cuPassword, setCuPassword]     = useState('');
  const [cuType, setCuType]             = useState<'regular'|'student'|'worker'>('regular');
  const [cuError, setCuError]           = useState('');
  const [cuLoading, setCuLoading]       = useState(false);

  // Driver signup
  const [drName, setDrName]             = useState('');
  const [drEmail, setDrEmail]           = useState('');
  const [drPhone, setDrPhone]           = useState('');
  const [drPassword, setDrPassword]     = useState('');
  const [drBike, setDrBike]             = useState('');
  const [drPlate, setDrPlate]           = useState('');
  const [drError, setDrError]           = useState('');
  const [drLoading, setDrLoading]       = useState(false);

  // Forgot password
  const [forgotEmail, setForgotEmail]   = useState('');
  const [forgotMsg, setForgotMsg]       = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  // Shop signup
  const [shOwnerName, setShOwnerName]   = useState('');
  const [shShopName, setShShopName]     = useState('');
  const [shEmail, setShEmail]           = useState('');
  const [shPhone, setShPhone]           = useState('');
  const [shPassword, setShPassword]     = useState('');
  const [shCategory, setShCategory]     = useState<ShopCategory>('Groceries');
  const [shZone, setShZone]             = useState('Zone 1');
  const [shError, setShError]           = useState('');
  const [shLoading, setShLoading]       = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail || !loginPassword) { setLoginError('Email and password are required.'); return; }
    setLoginLoading(true);
    const { error } = await signIn(loginEmail, loginPassword);
    setLoginLoading(false);
    if (error) { setLoginError(error); return; }
    navigate('/');
  }

  async function handleSignUpCustomer(e: React.FormEvent) {
    e.preventDefault();
    setCuError('');
    if (!cuName || !cuEmail || !cuPassword) { setCuError('Name, email and password are required.'); return; }
    if (cuPassword.length < 6) { setCuError('Password must be at least 6 characters.'); return; }
    setCuLoading(true);
    const { error } = await signUpCustomer({ email: cuEmail, password: cuPassword, name: cuName, phone: cuPhone || undefined, profileType: cuType });
    setCuLoading(false);
    if (error) { setCuError(error); return; }
    setView('login');
    setLoginEmail(cuEmail);
  }

  async function handleSignUpDriver(e: React.FormEvent) {
    e.preventDefault();
    setDrError('');
    if (!drName || !drEmail || !drPassword || !drBike) { setDrError('Name, email, password and bike type are required.'); return; }
    if (drPassword.length < 6) { setDrError('Password must be at least 6 characters.'); return; }
    setDrLoading(true);
    const { error } = await signUpDriver({ email: drEmail, password: drPassword, name: drName, phone: drPhone || undefined, bikeType: drBike, plateNumber: drPlate || undefined });
    setDrLoading(false);
    if (error) { setDrError(error); return; }
    setView('login');
    setLoginEmail(drEmail);
  }

  async function handleSignUpShop(e: React.FormEvent) {
    e.preventDefault();
    setShError('');
    if (!shOwnerName || !shShopName || !shEmail || !shPassword) { setShError('Owner name, shop name, email and password are required.'); return; }
    if (shPassword.length < 6) { setShError('Password must be at least 6 characters.'); return; }
    setShLoading(true);
    const { error } = await signUpShop({ email: shEmail, password: shPassword, ownerName: shOwnerName, phone: shPhone || undefined, shopName: shShopName, category: shCategory, zone: shZone });
    setShLoading(false);
    if (error) { setShError(error); return; }
    setView('login');
    setLoginEmail(shEmail);
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    if (!forgotEmail) return;
    setForgotLoading(true);
    const { error } = await resetPassword(forgotEmail);
    setForgotLoading(false);
    setForgotMsg(error ? error : 'Check your email for a reset link.');
  }

  // ── Brand panel (shared) ──
  const brandPanel = (
    <div className="login-brand">
      <div className="brand-logo">
        <div className="brand-logo-icon">🏍️</div>
        <div>
          <div className="brand-name">MotoRush</div>
        </div>
      </div>
      <h1 className="brand-headline">
        Fast rides,<br />
        <span>smart deliveries</span>
      </h1>
      <p className="brand-sub">
        Cameroon's first ride-sharing & shop delivery platform. Drivers earn more. Customers pay less.
      </p>
      <div className="brand-stats">
        <div>
          <div className="brand-stat-num">2,000+</div>
          <div className="brand-stat-label">Riders in Douala</div>
        </div>
        <div>
          <div className="brand-stat-num">500+</div>
          <div className="brand-stat-label">Moto drivers</div>
        </div>
        <div>
          <div className="brand-stat-num">30%</div>
          <div className="brand-stat-label">Cheaper parcels</div>
        </div>
      </div>
    </div>
  );

  // ── Forgot password view ──
  if (view === 'forgot') return (
    <div className="login-page">
      {brandPanel}
      <div className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <div className="login-mobile-logo-icon">🏍️</div>
            <strong style={{ fontSize: 'var(--text-xl)', fontWeight: 900 }}>MotoRush</strong>
          </div>
          <h2 className="login-title">Reset password</h2>
          <p className="login-subtitle">We'll send a link to your email</p>
          <form onSubmit={handleForgot}>
            <div className="auth-field">
              <label htmlFor="fe">Email</label>
              <input id="fe" type="email" value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
            </div>
            {forgotMsg && (
              <div className={forgotMsg.includes('Check') ? 'auth-success' : 'auth-error'}>{forgotMsg}</div>
            )}
            <button type="submit" className="auth-submit" disabled={forgotLoading}>
              {forgotLoading ? <Spinner size="sm" white /> : 'Send Reset Link'}
            </button>
          </form>
          <div className="auth-footer">
            <button type="button" className="auth-link" onClick={() => setView('login')}>← Back to login</button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Customer signup ──
  if (view === 'signup-customer') return (
    <div className="login-page">
      {brandPanel}
      <div className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <div className="login-mobile-logo-icon">🏍️</div>
            <strong style={{ fontSize: 'var(--text-xl)', fontWeight: 900 }}>MotoRush</strong>
          </div>
          <h2 className="login-title">Create account</h2>
          <p className="login-subtitle">Start riding and ordering in Douala</p>
          <form onSubmit={handleSignUpCustomer}>
            <div className="auth-row">
              <div className="auth-field">
                <label htmlFor="cu-name">Full Name</label>
                <input id="cu-name" type="text" value={cuName} onChange={e => setCuName(e.target.value)} placeholder="Alice Mbuh" required className="input-field" />
              </div>
              <div className="auth-field">
                <label htmlFor="cu-phone">Phone</label>
                <input id="cu-phone" type="tel" value={cuPhone} onChange={e => setCuPhone(e.target.value)} placeholder="+237 6XX XXX" className="input-field" />
              </div>
            </div>
            <div className="auth-field">
              <label htmlFor="cu-email">Email</label>
              <input id="cu-email" type="email" value={cuEmail} onChange={e => setCuEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
            </div>
            <div className="auth-field">
              <label htmlFor="cu-pw">Password</label>
              <input id="cu-pw" type="password" value={cuPassword} onChange={e => setCuPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} className="input-field" />
            </div>
            <div className="auth-field">
              <label htmlFor="cu-type">Profile type</label>
              <select id="cu-type" value={cuType} onChange={e => setCuType(e.target.value as any)} className="input-field">
                <option value="regular">Regular</option>
                <option value="student">Student — 15% discount</option>
                <option value="worker">Worker — 10% discount</option>
              </select>
            </div>
            {cuError && <div className="auth-error">{cuError}</div>}
            <button type="submit" className="auth-submit" disabled={cuLoading}>
              {cuLoading ? <Spinner size="sm" white /> : 'Create Customer Account'}
            </button>
          </form>
          <div className="auth-footer">
            Already have an account?{' '}
            <button type="button" className="auth-link" onClick={() => setView('login')}>Sign in</button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Driver signup ──
  if (view === 'signup-driver') return (
    <div className="login-page">
      {brandPanel}
      <div className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <div className="login-mobile-logo-icon">🏍️</div>
            <strong style={{ fontSize: 'var(--text-xl)', fontWeight: 900 }}>MotoRush</strong>
          </div>
          <h2 className="login-title">Become a driver</h2>
          <p className="login-subtitle">Your account needs admin approval before you can go online</p>
          <form onSubmit={handleSignUpDriver}>
            <div className="auth-row">
              <div className="auth-field">
                <label htmlFor="dr-name">Full Name</label>
                <input id="dr-name" type="text" value={drName} onChange={e => setDrName(e.target.value)} placeholder="John Doe" required className="input-field" />
              </div>
              <div className="auth-field">
                <label htmlFor="dr-phone">Phone</label>
                <input id="dr-phone" type="tel" value={drPhone} onChange={e => setDrPhone(e.target.value)} placeholder="+237 6XX XXX" className="input-field" />
              </div>
            </div>
            <div className="auth-field">
              <label htmlFor="dr-email">Email</label>
              <input id="dr-email" type="email" value={drEmail} onChange={e => setDrEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
            </div>
            <div className="auth-field">
              <label htmlFor="dr-pw">Password</label>
              <input id="dr-pw" type="password" value={drPassword} onChange={e => setDrPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} className="input-field" />
            </div>
            <div className="auth-row">
              <div className="auth-field">
                <label htmlFor="dr-bike">Bike Type & Model</label>
                <input id="dr-bike" type="text" value={drBike} onChange={e => setDrBike(e.target.value)} placeholder="Yamaha XTZ 125" required className="input-field" />
              </div>
              <div className="auth-field">
                <label htmlFor="dr-plate">Plate Number</label>
                <input id="dr-plate" type="text" value={drPlate} onChange={e => setDrPlate(e.target.value)} placeholder="LT-456-CY" className="input-field" />
              </div>
            </div>
            {drError && <div className="auth-error">{drError}</div>}
            <button type="submit" className="auth-submit" disabled={drLoading}>
              {drLoading ? <Spinner size="sm" white /> : 'Apply as Driver'}
            </button>
          </form>
          <div className="auth-footer">
            <button type="button" className="auth-link" onClick={() => setView('login')}>← Back to login</button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Shop signup ──
  if (view === 'signup-shop') return (
    <div className="login-page">
      {brandPanel}
      <div className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <div className="login-mobile-logo-icon">🏍️</div>
            <strong style={{ fontSize: 'var(--text-xl)', fontWeight: 900 }}>MotoRush</strong>
          </div>
          <h2 className="login-title">List your shop</h2>
          <p className="login-subtitle">Reach customers across Douala — your shop opens once you're ready</p>
          <form onSubmit={handleSignUpShop}>
            <div className="auth-row">
              <div className="auth-field">
                <label htmlFor="sh-owner">Your Name</label>
                <input id="sh-owner" type="text" value={shOwnerName} onChange={e => setShOwnerName(e.target.value)} placeholder="Jane Ekwalla" required className="input-field" />
              </div>
              <div className="auth-field">
                <label htmlFor="sh-phone">Phone</label>
                <input id="sh-phone" type="tel" value={shPhone} onChange={e => setShPhone(e.target.value)} placeholder="+237 6XX XXX" className="input-field" />
              </div>
            </div>
            <div className="auth-field">
              <label htmlFor="sh-shop-name">Shop Name</label>
              <input id="sh-shop-name" type="text" value={shShopName} onChange={e => setShShopName(e.target.value)} placeholder="Fresh Market" required className="input-field" />
            </div>
            <div className="auth-row">
              <div className="auth-field">
                <label htmlFor="sh-category">Category</label>
                <select id="sh-category" value={shCategory} onChange={e => setShCategory(e.target.value as ShopCategory)} className="input-field">
                  {SHOP_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="auth-field">
                <label htmlFor="sh-zone">Zone</label>
                <input id="sh-zone" type="text" value={shZone} onChange={e => setShZone(e.target.value)} placeholder="Zone 1" className="input-field" />
              </div>
            </div>
            <div className="auth-field">
              <label htmlFor="sh-email">Email</label>
              <input id="sh-email" type="email" value={shEmail} onChange={e => setShEmail(e.target.value)} placeholder="you@example.com" required className="input-field" />
            </div>
            <div className="auth-field">
              <label htmlFor="sh-pw">Password</label>
              <input id="sh-pw" type="password" value={shPassword} onChange={e => setShPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} className="input-field" />
            </div>
            {shError && <div className="auth-error">{shError}</div>}
            <button type="submit" className="auth-submit" disabled={shLoading}>
              {shLoading ? <Spinner size="sm" white /> : 'Create Shop Account'}
            </button>
          </form>
          <div className="auth-footer">
            <button type="button" className="auth-link" onClick={() => setView('login')}>← Back to login</button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Main login view ──
  return (
    <div className="login-page">
      {brandPanel}
      <div className="login-form-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-logo">
            <div className="login-mobile-logo-icon">🏍️</div>
            <strong style={{ fontSize: 'var(--text-xl)', fontWeight: 900 }}>MotoRush</strong>
          </div>

          <h2 className="login-title">Welcome back</h2>
          <p className="login-subtitle">Sign in to your account</p>

          <form onSubmit={handleLogin}>
            <div className="auth-field">
              <label htmlFor="login-email">Email</label>
              <input id="login-email" type="email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" className="input-field" />
            </div>
            <div className="auth-field">
              <label htmlFor="login-password">Password</label>
              <input id="login-password" type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} placeholder="••••••••" required autoComplete="current-password" className="input-field" />
            </div>
            {loginError && <div className="auth-error">{loginError}</div>}
            <div className="auth-forgot">
              <button type="button" className="auth-link" onClick={() => setView('forgot')}>Forgot password?</button>
            </div>
            <button type="submit" className="auth-submit" disabled={loginLoading}>
              {loginLoading ? <Spinner size="sm" white /> : 'Sign In'}
            </button>
          </form>

          <div className="auth-divider">or create an account</div>

          <div className="auth-signup-btns">
            <button type="button" className="auth-role-btn" onClick={() => setView('signup-customer')}>
              <span className="auth-role-icon">🧍</span>
              <div>
                <div className="auth-role-label">Sign up as Customer</div>
                <div className="auth-role-sub">Book rides & order from shops</div>
              </div>
            </button>
            <button type="button" className="auth-role-btn" onClick={() => setView('signup-driver')}>
              <span className="auth-role-icon">🏍️</span>
              <div>
                <div className="auth-role-label">Become a Driver</div>
                <div className="auth-role-sub">Earn extra income on your routes</div>
              </div>
            </button>
            <button type="button" className="auth-role-btn" onClick={() => setView('signup-shop')}>
              <span className="auth-role-icon">🏪</span>
              <div>
                <div className="auth-role-label">List Your Shop</div>
                <div className="auth-role-sub">Sell groceries, food & more on MotoRush</div>
              </div>
            </button>
          </div>

          <div className="auth-footer">
            Admin?{' '}
            <button type="button" className="auth-link" onClick={() => navigate('/admin')}>Go to Admin Portal →</button>
          </div>
        </div>
      </div>
    </div>
  );
}
