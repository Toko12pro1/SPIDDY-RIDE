import React, { useEffect } from 'react'
import { usePath, navigate } from './router'
import Login from './pages/Login/Login'
import Customer from './pages/Customer/Customer'
import Driver from './pages/Driver/Driver'
import ShopOwner from './pages/ShopOwner/ShopOwner'
import Admin from './pages/Admin/Admin'
import ShopsHome from './pages/Shops/ShopsHome'
import ShopDetail from './pages/Shops/ShopDetail'
import ShopsCart from './pages/Shops/ShopsCart'
import { ShopsProvider } from './contexts/ShopsContext'
import { ProfileProvider, useProfile } from './contexts/ProfileContext'
import { AdminAuthProvider } from './contexts/AdminAuthContext'
import './App.css'

function AppContent() {
  const path = usePath()
  const { profile, loading } = useProfile()

  // Auto-redirect once profile is loaded
  useEffect(() => {
    if (loading) return
    if (!profile) return
    const role = profile.role
    if (path === '/' || path === '/login') {
      if (role === 'customer') navigate('/customer')
      else if (role === 'driver') navigate('/driver')
      else if (role === 'shop') navigate('/shop-owner')
      else if (role === 'admin') navigate('/admin')
    }
  }, [profile, loading, path])

  if (loading) {
    return (
      <div className="app-loading">
        <div className="loading-spinner" />
      </div>
    )
  }

  function render() {
    // Shop routes — customer only
    if (path === '/customer/shops') {
      if (!profile || profile.role !== 'customer') return <Login />
      return <ShopsProvider><ShopsHome /></ShopsProvider>
    }
    if (path.startsWith('/customer/shops/')) {
      if (!profile || profile.role !== 'customer') return <Login />
      const shopId = path.split('/')[3]
      if (shopId === 'cart') return <ShopsProvider><ShopsCart /></ShopsProvider>
      return <ShopsProvider><ShopDetail shopId={shopId} /></ShopsProvider>
    }

    switch (path) {
      case '/':
      case '/login':
        return <Login />
      case '/customer':
        if (!profile || profile.role !== 'customer') return <Login />
        return <Customer />
      case '/driver':
        if (!profile || profile.role !== 'driver') return <Login />
        return <Driver />
      case '/shop-owner':
        if (!profile || profile.role !== 'shop') return <Login />
        return <ShopOwner />
      case '/admin':
        return <Admin />
      default:
        return (
          <div className="not-found">
            <h1>404 — Page not found</h1>
            <button type="button" onClick={() => navigate('/login')}>Go Home</button>
          </div>
        )
    }
  }

  return <div className="app">{render()}</div>
}

export default function App() {
  return (
    <ProfileProvider>
      <AdminAuthProvider>
        <AppContent />
      </AdminAuthProvider>
    </ProfileProvider>
  )
}
