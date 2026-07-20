import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="empty-state" style={{ minHeight: '60vh', justifyContent: 'center' }}>
      <div className="empty-state-icon" style={{ fontSize: '4rem' }}>🔍</div>
      <h2 className="empty-state-title" style={{ fontSize: '1.75rem', marginTop: '1rem' }}>404 - Page Not Found</h2>
      <p style={{ maxWidth: '400px', margin: '0.5rem auto 1.5rem auto' }}>
        The page you are looking for does not exist or has been moved.
      </p>
      <Link to="/" className="btn btn-primary">
        Go to Dashboard
      </Link>
    </div>
  );
}
