import React, { createContext, useState, useEffect, useContext } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Check localStorage on boot
    const verifyStoredAuth = async () => {
      const stored = localStorage.getItem('local_loan_tracker_auth');
      if (stored) {
        try {
          const { token: storedToken, user: storedUser } = JSON.parse(stored);
          
          // Verify with backend /api/me
          const res = await fetch('/api/me', {
            headers: {
              'Authorization': `Bearer ${storedToken}`
            }
          });
          
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
            setToken(storedToken);
          } else {
            // Token is invalid/expired, automatically logout
            localStorage.removeItem('local_loan_tracker_auth');
            setUser(null);
            setToken(null);
          }
        } catch (e) {
          console.error("Auth validation failed", e);
          localStorage.removeItem('local_loan_tracker_auth');
        }
      }
      setLoading(false);
    };

    verifyStoredAuth();
  }, []);

  const login = async (username, password) => {
    setError(null);
    try {
      const localUsers = JSON.parse(localStorage.getItem('local_loan_tracker_created_admins') || '[]');
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password, localUsers })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Login failed. Please try again.');
      }

      const authData = {
        token: data.token,
        user: data.user
      };

      localStorage.setItem('local_loan_tracker_auth', JSON.stringify(authData));
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } catch (e) {
      setError(e.message);
      throw e;
    }
  };

  const logout = () => {
    localStorage.removeItem('local_loan_tracker_auth');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, error, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
