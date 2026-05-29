import React, { useState } from 'react';
import AdminOverview from './AdminOverview';
import AdminUsers from './AdminUsers';
import AdminRides from './AdminRides';
import AdminPricing from './AdminPricing';
import AdminFinance from './AdminFinance';
import AdminAnalytics from './AdminAnalytics';
import AdminMessages from './AdminMessages';
import AdminNotifications from './AdminNotifications';
import AdminDriverDocs from './AdminDriverDocs';
import AdminSettings from './AdminSettings';
import AdminAuditLog from './AdminAuditLog';
import AdminLiveMap from './AdminLiveMap';
import AdminLogin from './AdminLogin';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { Avatar } from '../../components/ui/Avatar';
import { Clock } from '../../components/ui/Clock';
import './AdminStyles.css';

type Tab =
  | 'overview' | 'analytics' | 'users' | 'docs'
  | 'rides' | 'map' | 'pricing' | 'finance'
  | 'messages' | 'notifications' | 'audit' | 'settings';

const NAV: { id: Tab; icon: string; label: string; section?: string; badge?: number }[] = [
  { id: 'overview',      icon: '📊', label: 'Overview',       section: 'Operations' },
  { id: 'analytics',     icon: '📈', label: 'Analytics' },
  { id: 'map',           icon: '🗺️', label: 'Live Map' },
  { id: 'users',         icon: '👥', label: 'Users & Drivers', section: 'Management' },
  { id: 'docs',          icon: '📋', label: 'Driver Docs' },
  { id: 'rides',         icon: '🏍️', label: 'Rides & Orders' },
  { id: 'pricing',       icon: '💰', label: 'Pricing',         section: 'Finance' },
  { id: 'finance',       icon: '💳', label: 'Finance' },
  { id: 'messages',      icon: '💬', label: 'Messages',        section: 'System' },
  { id: 'notifications', icon: '🔔', label: 'Notifications' },
  { id: 'audit',         icon: '🔍', label: 'Audit Log' },
  { id: 'settings',      icon: '⚙️', label: 'Settings' },
];

const PAGE_META: Record<Tab, { title: string; sub: string }> = {
  overview:      { title: 'Overview',        sub: 'Platform health & live operations' },
  analytics:     { title: 'Analytics',       sub: 'Revenue trends, growth & insights' },
  map:           { title: 'Live Map',         sub: 'Active drivers & ongoing rides' },
  users:         { title: 'Users & Drivers', sub: 'Manage customers, drivers and shops' },
  docs:          { title: 'Driver Docs',     sub: 'Review pending verification documents' },
  rides:         { title: 'Rides & Orders',  sub: 'Track and manage all ride & delivery operations' },
  pricing:       { title: 'Pricing',         sub: 'Fare rules, discounts & promotions' },
  finance:       { title: 'Finance',         sub: 'Revenue, payouts & financial reports' },
  messages:      { title: 'Messages',        sub: 'Support conversations with users' },
  notifications: { title: 'Notifications',   sub: 'Send announcements to users and drivers' },
  audit:         { title: 'Audit Log',       sub: 'Full history of admin actions' },
  settings:      { title: 'Settings',        sub: 'Platform configuration & preferences' },
};

function renderTab(tab: Tab) {
  switch (tab) {
    case 'overview':      return <AdminOverview />;
    case 'analytics':     return <AdminAnalytics />;
    case 'map':           return <AdminLiveMap />;
    case 'users':         return <AdminUsers />;
    case 'docs':          return <AdminDriverDocs />;
    case 'rides':         return <AdminRides />;
    case 'pricing':       return <AdminPricing />;
    case 'finance':       return <AdminFinance />;
    case 'messages':      return <AdminMessages />;
    case 'notifications': return <AdminNotifications />;
    case 'audit':         return <AdminAuditLog />;
    case 'settings':      return <AdminSettings />;
  }
}

export default function Admin() {
  const { isLoggedIn, adminName, adminProfile, logout } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!isLoggedIn) return <AdminLogin />;

  const meta = PAGE_META[activeTab];

  const selectTab = (id: Tab) => {
    setActiveTab(id);
    setMobileOpen(false);
  };

  return (
    <div className="admin-shell">
      {/* Sidebar overlay (mobile) */}
      {mobileOpen && (
        <div
          className="sidebar-overlay visible"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">🏍️</div>
          <div>
            <div className="sidebar-brand-name">MotoRush</div>
            <div className="sidebar-brand-sub">Admin Console</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map((item) => (
            <React.Fragment key={item.id}>
              {item.section && (
                <div className="sidebar-section-label">{item.section}</div>
              )}
              <button
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => selectTab(item.id)}
                title={item.label}
              >
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
                {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-admin-row">
            <Avatar name={adminName ?? 'Admin'} size="sm" />
            <div>
              <div className="sidebar-admin-name">{adminName ?? 'Admin'}</div>
              <div className="sidebar-admin-role">Administrator</div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setCollapsed(v => !v)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? '→' : '← Collapse'}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="admin-main">
        {/* Topbar */}
        <div className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="topbar-hamburger"
              onClick={() => setMobileOpen(v => !v)}
              aria-label="Toggle menu"
            >
              ☰
            </button>
            <div>
              <div className="topbar-page-title">{meta.title}</div>
              <div className="topbar-page-sub">{meta.sub}</div>
            </div>
          </div>
          <div className="admin-topbar-right">
            <Clock />
            <div className="topbar-search">
              <span className="search-icon-sm">🔍</span>
              <input placeholder="Search…" aria-label="Search admin" />
            </div>
            <button type="button" className="topbar-icon-btn" title="Notifications">
              🔔
              <span className="topbar-notif-dot" />
            </button>
            <button type="button" className="topbar-icon-btn btn-danger" title="Logout" onClick={logout}>
              🚪
            </button>
          </div>
        </div>

        {/* Page content */}
        <div className="admin-content">
          {renderTab(activeTab)}
        </div>
      </main>
    </div>
  );
}
