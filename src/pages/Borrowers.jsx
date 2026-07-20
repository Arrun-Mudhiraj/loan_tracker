import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLoanData } from '../context/LoanDataContext';
import { useToast } from '../context/ToastContext';
import { 
  Search, 
  UserPlus, 
  Archive, 
  RotateCcw, 
  Trash2, 
  Phone, 
  MapPin, 
  PlusCircle, 
  AlertOctagon 
} from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import Badge from '../components/Badge';
import { formatCurrency } from '../utils/loanUtils';

export default function Borrowers() {
  const { 
    borrowers, 
    loans, 
    installments, 
    deleteBorrower, 
    archiveBorrower, 
    restoreBorrower 
  } = useLoanData();

  const { addToast } = useToast();
  const navigate = useNavigate();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('active'); // active, archived, all

  // Confirm Actions States
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [selectedBorrower, setSelectedBorrower] = useState(null);

  // Helper calculation
  const getBorrowerMetrics = (bId) => {
    const bLoans = loans.filter(l => l.borrowerId === bId && l.status !== 'cancelled');
    const activeLoans = bLoans.filter(l => l.status === 'active');
    
    let totalRepayments = 0;
    let totalCollected = 0;
    
    bLoans.forEach(l => {
      totalRepayments += Number(l.totalRepayment !== undefined && l.totalRepayment !== null ? l.totalRepayment : l.principal);
    });

    const bLoanIds = bLoans.map(l => l.id);
    installments.forEach(inst => {
      if (bLoanIds.includes(inst.loanId) && inst.isPaid) {
        totalCollected += Number(inst.paidAmount);
      }
    });

    const balance = Math.max(0, totalRepayments - totalCollected);

    return {
      totalLoans: bLoans.length,
      activeLoans: activeLoans.length,
      outstandingBalance: balance
    };
  };

  // Filtered Borrowers list
  const filteredBorrowers = borrowers.filter(b => {
    const matchesSearch = 
      b.name.toLowerCase().includes(search.toLowerCase()) || 
      b.phone.includes(search);
    
    if (filterStatus === 'active') {
      return matchesSearch && !b.archived;
    } else if (filterStatus === 'archived') {
      return matchesSearch && b.archived;
    }
    return matchesSearch;
  });

  // Action Triggers
  const handleDeleteClick = (b, e) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedBorrower(b);
    setDeleteConfirmOpen(true);
  };

  const handleArchiveClick = (b, e) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedBorrower(b);
    setArchiveConfirmOpen(true);
  };

  const handleRestoreClick = (b, e) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedBorrower(b);
    setRestoreConfirmOpen(true);
  };

  // Action Handlers
  const handleConfirmDelete = () => {
    if (selectedBorrower) {
      deleteBorrower(selectedBorrower.id);
      addToast(`Borrower "${selectedBorrower.name}" and all associated loans and installments have been deleted.`, 'success');
    }
    setDeleteConfirmOpen(false);
    setSelectedBorrower(null);
  };

  const handleConfirmArchive = () => {
    if (selectedBorrower) {
      archiveBorrower(selectedBorrower.id);
      addToast(`Borrower "${selectedBorrower.name}" has been archived.`, 'info');
    }
    setArchiveConfirmOpen(false);
    setSelectedBorrower(null);
  };

  const handleConfirmRestore = () => {
    if (selectedBorrower) {
      restoreBorrower(selectedBorrower.id);
      addToast(`Borrower "${selectedBorrower.name}" has been restored to active list.`, 'success');
    }
    setRestoreConfirmOpen(false);
    setSelectedBorrower(null);
  };

  // Details for Selected Borrower warnings
  const selectedMetrics = selectedBorrower ? getBorrowerMetrics(selectedBorrower.id) : null;
  const hasActiveLoans = selectedMetrics?.activeLoans > 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Borrowers</h1>
          <p className="page-subtitle">Manage lender profiles, active accounts, and archival states.</p>
        </div>
        <Link to="/add-borrower" className="btn btn-primary no-print">
          <PlusCircle size={18} />
          <span>Add Borrower</span>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="filter-bar no-print">
        <div className="filter-item" style={{ minWidth: '250px' }}>
          <label className="form-label">Search</label>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search by name or phone..."
              style={{ paddingLeft: '2.5rem' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Search 
              size={18} 
              style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} 
            />
          </div>
        </div>

        <div className="filter-item">
          <label className="form-label">Status Filter</label>
          <select 
            className="form-control" 
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="active">Active Borrowers</option>
            <option value="archived">Archived Borrowers</option>
            <option value="all">All Borrowers</option>
          </select>
        </div>
      </div>

      {/* Borrowers Table */}
      {filteredBorrowers.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">👤</div>
          <h3 className="empty-state-title">No Borrowers Found</h3>
          <p>No borrower accounts match your query or filters. Create one to begin.</p>
          <Link to="/add-borrower" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Add Borrower
          </Link>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Borrower Info</th>
                <th>Area / Village</th>
                <th>Active Loans</th>
                <th>Outstanding Balance</th>
                <th>Status</th>
                <th className="no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBorrowers.map(b => {
                const metrics = getBorrowerMetrics(b.id);
                return (
                  <tr key={b.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>
                        <Link to={`/borrower/${b.id}`} style={{ color: 'var(--color-primary)' }}>
                          {b.name}
                        </Link>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.15rem' }}>
                        <Phone size={12} /> {b.phone}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.9rem' }}>
                        <MapPin size={12} color="var(--text-secondary)" />
                        <span>{b.area || 'N/A'}</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 600, textAlign: 'center' }}>
                      {metrics.activeLoans} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>/ {metrics.totalLoans}</span>
                    </td>
                    <td style={{ fontWeight: 700, color: metrics.outstandingBalance > 0 ? 'var(--color-primary)' : 'var(--text-muted)' }}>
                      {formatCurrency(metrics.outstandingBalance)}
                    </td>
                    <td>
                      <Badge status={b.archived ? 'paused' : 'active'} text={b.archived ? 'Archived' : 'Active'} />
                    </td>
                    <td className="no-print">
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Link to={`/borrower/${b.id}`} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                          View Details
                        </Link>
                        {b.archived ? (
                          <button 
                            className="btn btn-secondary btn-icon" 
                            title="Restore"
                            onClick={(e) => handleRestoreClick(b, e)}
                          >
                            <RotateCcw size={14} color="var(--color-success)" />
                          </button>
                        ) : (
                          <button 
                            className="btn btn-secondary btn-icon" 
                            title="Archive"
                            onClick={(e) => handleArchiveClick(b, e)}
                          >
                            <Archive size={14} color="var(--color-warning)" />
                          </button>
                        )}
                        <button 
                          className="btn btn-secondary btn-icon" 
                          title="Delete"
                          onClick={(e) => handleDeleteClick(b, e)}
                        >
                          <Trash2 size={14} color="var(--color-danger)" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Archive Confirmation */}
      <ConfirmDialog
        isOpen={archiveConfirmOpen}
        title="Archive Borrower"
        message={`Are you sure you want to archive "${selectedBorrower?.name}"? Archived borrowers cannot receive new loans until restored.`}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveConfirmOpen(false)}
        confirmText="Archive"
        cancelText="Cancel"
      />

      {/* Restore Confirmation */}
      <ConfirmDialog
        isOpen={restoreConfirmOpen}
        title="Restore Borrower"
        message={`Restore "${selectedBorrower?.name}" to active status?`}
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreConfirmOpen(false)}
        confirmText="Restore"
        cancelText="Cancel"
      />

      {/* Delete Confirmation (With warnings for active loans) */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title="DELETE BORROWER ACCOUNT?"
        isDanger={true}
        message={
          hasActiveLoans ? (
            <span style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ color: 'var(--color-danger)', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <AlertOctagon size={16} /> WARNING: This borrower has ACTIVE loans!
              </span>
              <span>Deleting this borrower will permanently delete all associated active loans and all installment repayment histories. This cannot be undone.</span>
            </span>
          ) : (
            `Are you sure you want to permanently delete "${selectedBorrower?.name}"? All loan and installment repayment history for this borrower will be deleted.`
          )
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
        confirmText={hasActiveLoans ? "Force Delete Everything" : "Delete Account"}
        cancelText="Cancel"
      />
    </div>
  );
}
