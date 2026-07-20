import React from 'react';

export default function StatCard({ label, value, icon: Icon, colorClass = '' }) {
  return (
    <div className="card stat-card">
      <div>
        <span className="stat-label">{label}</span>
        <div className="stat-value">{value}</div>
      </div>
      {Icon && (
        <div className={`stat-icon ${colorClass}`}>
          <Icon size={20} />
        </div>
      )}
    </div>
  );
}
