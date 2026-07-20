import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutGrid, 
  Users, 
  UserPlus, 
  CircleDollarSign, 
  BarChart3, 
  Settings as SettingsIcon, 
  LogOut,
  Menu,
  X
} from 'lucide-react';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutGrid },
    { to: '/borrowers', label: 'Borrowers', icon: Users },
    { to: '/add-borrower', label: 'Add Borrower', icon: UserPlus },
    { to: '/add-loan', label: 'Add Loan', icon: CircleDollarSign },
    { to: '/reports', label: 'Reports', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: SettingsIcon },
  ];

  const renderNavLinks = (closeMenu = false) => {
    return navItems.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={() => {
            if (closeMenu) setMobileMenuOpen(false);
          }}
        >
          <Icon size={18} />
          <span>{item.label}</span>
        </NavLink>
      );
    });
  };

  const initials = user?.displayName ? user.displayName.split(' ').map(n => n[0]).join('').toUpperCase() : 'A';

  return (
    <div className="app-container">
      {/* Mobile Top Header */}
      <header className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div className="logo-icon" style={{ padding: '0.25rem' }}>
            <span style={{ fontSize: '1.25rem' }}>💸</span>
          </div>
          <span className="logo-text" style={{ fontSize: '1.1rem' }}>Local Loan Tracker</span>
        </div>
        <button 
          className="mobile-menu-btn" 
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
        >
          <Menu size={24} />
        </button>
      </header>

      {/* Mobile Sidebar Overlay */}
      <div 
        className={`mobile-sidebar-overlay ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Mobile Sidebar Drawer */}
      <div className={`mobile-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-header" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div className="logo-icon" style={{ padding: '0.25rem' }}>
              <span style={{ fontSize: '1.25rem' }}>💸</span>
            </div>
            <span className="logo-text" style={{ fontSize: '1.1rem' }}>Local Loan Tracker</span>
          </div>
          <button 
            style={{ cursor: 'pointer', padding: '0.25rem' }} 
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={24} />
          </button>
        </div>
        
        <nav className="sidebar-nav">
          {renderNavLinks(true)}
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">{initials}</div>
            <div className="user-info">
              <span className="user-name">{user?.displayName || 'Admin'}</span>
              <span className="user-role">Administrator</span>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Desktop Sidebar */}
      <aside className="sidebar no-print">
        <div className="sidebar-header">
          <div className="logo-icon">
            <span style={{ fontSize: '1.5rem' }}>💸</span>
          </div>
          <span className="logo-text">Local Loan Tracker</span>
        </div>

        <nav className="sidebar-nav">
          {renderNavLinks(false)}
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">{initials}</div>
            <div className="user-info">
              <span className="user-name">{user?.displayName || 'Admin'}</span>
              <span className="user-role">Administrator</span>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Page Area */}
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
