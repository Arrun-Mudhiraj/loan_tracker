import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// Contexts
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LoanDataProvider } from './context/LoanDataContext';

// Components
import Layout from './components/Layout';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Borrowers from './pages/Borrowers';
import AddBorrower from './pages/AddBorrower';
import BorrowerDetails from './pages/BorrowerDetails';
import AddLoan from './pages/AddLoan';
import LoanDetails from './pages/LoanDetails';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

// Guard for Authenticated Routes
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        minHeight: '100vh', 
        alignItems: 'center', 
        justifyContent: 'center', 
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-secondary)',
        fontSize: '0.9rem'
      }}>
        Verifying secure session credentials...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Layout>{children}</Layout>;
};

// Guard for Unauthenticated (Guest) Routes
const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        minHeight: '100vh', 
        alignItems: 'center', 
        justifyContent: 'center', 
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-secondary)',
        fontSize: '0.9rem'
      }}>
        Checking active session...
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <ToastProvider>
          <LoanDataProvider>
            <Routes>
              {/* Public Guest Routes */}
              <Route 
                path="/login" 
                element={
                  <PublicRoute>
                    <Login />
                  </PublicRoute>
                } 
              />

              {/* Private Protected Routes */}
              <Route 
                path="/" 
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/borrowers" 
                element={
                  <ProtectedRoute>
                    <Borrowers />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/add-borrower" 
                element={
                  <ProtectedRoute>
                    <AddBorrower />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/edit-borrower/:id" 
                element={
                  <ProtectedRoute>
                    <AddBorrower />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/borrower/:id" 
                element={
                  <ProtectedRoute>
                    <BorrowerDetails />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/add-loan" 
                element={
                  <ProtectedRoute>
                    <AddLoan />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/loan/:id" 
                element={
                  <ProtectedRoute>
                    <LoanDetails />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/reports" 
                element={
                  <ProtectedRoute>
                    <Reports />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/settings" 
                element={
                  <ProtectedRoute>
                    <Settings />
                  </ProtectedRoute>
                } 
              />

              {/* Fallback 404 Route */}
              <Route 
                path="*" 
                element={
                  <ProtectedRoute>
                    <NotFound />
                  </ProtectedRoute>
                } 
              />
            </Routes>
          </LoanDataProvider>
        </ToastProvider>
      </AuthProvider>
    </Router>
  );
}
