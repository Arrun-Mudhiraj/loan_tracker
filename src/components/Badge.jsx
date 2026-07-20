import React from 'react';

export default function Badge({ status, text }) {
  let badgeClass = 'badge-info';
  const displayStatus = text || status;

  switch (status?.toLowerCase()) {
    case 'active':
    case 'paid':
      badgeClass = 'badge-success';
      break;
    case 'overdue':
      badgeClass = 'badge-danger';
      break;
    case 'due today':
    case 'upcoming':
      badgeClass = 'badge-warning';
      break;
    case 'completed':
      badgeClass = 'badge-success';
      break;
    case 'paused':
      badgeClass = 'badge-paused';
      break;
    case 'cancelled':
      badgeClass = 'badge-danger';
      break;
    default:
      badgeClass = 'badge-info';
  }

  return (
    <span className={`badge ${badgeClass}`}>
      {displayStatus}
    </span>
  );
}
