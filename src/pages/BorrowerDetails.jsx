import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useLoanData } from '../context/LoanDataContext';
import { useToast } from '../context/ToastContext';
import { 
  ArrowLeft, 
  Edit3, 
  Archive, 
  RotateCcw, 
  Trash2, 
  PlusCircle, 
  Coins,
  MapPin,
  Calendar,
  Phone,
  BookOpen,
  ArrowUpRight,
  AlertTriangle
} from 'lucide-react';
import Badge from '../components/Badge';
import ConfirmDialog from '../components/ConfirmDialog';
import { formatCurrency, formatDateForDisplay } from '../utils/loanUtils';

export default function BorrowerDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  
  const { 
    borrowers, 
    loans, 
    installments, 
    archiveBorrower, 
    restoreBorrower, 
    deleteBorrower,
    updateLoanStatus
  } = useLoanData();

  // Find borrower
  const borrower = borrowers.find(b => b.id === id);

  // States for confirmation dialogues
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);

  if (!borrower) {
    return (
      <div className="empty-state">
        <h3 className="empty-state-title">Borrower Not Found</h3>
        <p>The requested borrower profile does not exist.</p>
        <Link to="/borrowers" className="btn btn-primary" style={{ marginTop: '1rem' }}>
          Back to Borrowers
        </Link>
      </div>
    );
  }

  // Filter loans for this borrower
  const borrowerLoans = loans.filter(l => l.borrowerId === id && l.status !== 'cancelled');

  // Compute stats across all borrower loans
  let totalLent = 0;
  let totalRepaymentTarget = 0;
  let totalCollected = 0;
  let activeLoansCount = 0;

  borrowerLoans.forEach(loan => {
    totalLent += Number(loan.principal);
    totalRepaymentTarget += Number(loan.totalRepayment !== undefined && loan.totalRepayment !== null ? loan.totalRepayment : loan.principal);
    if (loan.status === 'active') activeLoansCount++;
  });

  const bLoanIds = borrowerLoans.map(l => l.id);
  installments.forEach(inst => {
    if (bLoanIds.includes(inst.loanId) && inst.isPaid) {
      totalCollected += Number(inst.paidAmount);
    }
  });

  const outstandingBalance = Math.max(0, totalRepaymentTarget - totalCollected);

  // Action confirmations
  const handleConfirmArchive = () => {
    archiveBorrower(borrower.id);
    addToast(`Borrower "${borrower.name}" has been archived.`, 'info');
    setArchiveConfirmOpen(false);
  };

  const handleConfirmRestore = () => {
    restoreBorrower(borrower.id);
    addToast(`Borrower "${borrower.name}" has been restored to active status.`, 'success');
    setRestoreConfirmOpen(false);
  };

  const handleConfirmDelete = () => {
    deleteBorrower(borrower.id);
    addToast(`Borrower "${borrower.name}" and all historical data have been deleted.`, 'success');
    setDeleteConfirmOpen(false);
    navigate('/borrowers');
  };

  return (
    <div>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link to="/borrowers" className="btn btn-secondary btn-icon" style={{ padding: '0.4rem' }}>
              <ArrowLeft size={16} />
            </Link>
            <h1 className="page-title">{borrower.name}</h1>
            <Badge status={borrower.archived ? 'paused' : 'active'} text={borrower.archived ? 'Archived' : 'Active'} />
          </div>
          <p className="page-subtitle" style={{ marginLeft: '2.5rem' }}>
            Borrower Profile ID: <code>{borrower.id}</code>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }} className="no-print">
          <Link to={`/edit-borrower/${borrower.id}`} className="btn btn-secondary">
            <Edit3 size={16} />
            <span>Edit Profile</span>
          </Link>

          {borrower.archived ? (
            <button className="btn btn-secondary" onClick={() => setRestoreConfirmOpen(true)}>
              <RotateCcw size={16} color="var(--color-success)" />
              <span>Restore Account</span>
            </button>
          ) : (
            <button className="btn btn-secondary" onClick={() => setArchiveConfirmOpen(true)}>
              <Archive size={16} color="var(--color-warning)" />
              <span>Archive Account</span>
            </button>
          )}

          <button className="btn btn-danger" onClick={() => setDeleteConfirmOpen(true)}>
            <Trash2 size={16} />
            <span>Delete Account</span>
          </button>
        </div>
      </div>

      <div className="detail-grid">
        {/* Left Column (Loan History) */}
        <div>
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Loan Repayment Accounts</h2>
              {!borrower.archived && (
                <Link to={`/add-loan?borrowerId=${borrower.id}`} className="btn btn-primary no-print" style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}>
                  <PlusCircle size={14} />
                  <span>New Loan</span>
                </Link>
              )}
            </div>

            {borrowerLoans.length === 0 ? (
              <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <Coins size={40} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No Loan History</div>
                <p style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>This borrower has not been granted any loans yet.</p>
                {!borrower.archived && (
                  <Link to={`/add-loan?borrowerId=${borrower.id}`} className="btn btn-primary" style={{ marginTop: '1rem' }}>
                    Grant First Loan
                  </Link>
                )}
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Principal</th>
                      <th>Weekly Amt</th>
                      <th>Day</th>
                      <th>Paid / Total</th>
                      <th>Status</th>
                      <th className="no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {borrowerLoans.map(loan => {
                      const loanInsts = installments.filter(inst => inst.loanId === loan.id);
                      let loanPaid = 0;
                      loanInsts.forEach(inst => {
                        if (inst.isPaid) loanPaid += Number(inst.paidAmount);
                      });
                      const remaining = Math.max(0, Number(loan.principal) - loanPaid);

                      return (
                        <tr key={loan.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{formatCurrency(loan.principal)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              Given: {formatDateForDisplay(loan.loanGivenDate)}
                            </div>
                          </td>
                          <td style={{ fontWeight: 600 }}>{formatCurrency(loan.weeklyInstallment)}</td>
                          <td>{loan.repaymentWeekday}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{formatCurrency(loanPaid)}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              Bal: {formatCurrency(remaining)}
                            </div>
                          </td>
                          <td>
                            <Badge status={loan.status} />
                          </td>
                          <td className="no-print">
                            <Link to={`/loan/${loan.id}`} className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <span>Schedule</span>
                              <ArrowUpRight size={12} />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (Borrower Profile Info) */}
        <div>
          <div className="detail-section">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.25rem' }}>Borrower Info</h3>
            
            <div className="detail-row">
              <span className="detail-label">Name</span>
              <span className="detail-value">{borrower.name}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Phone</span>
              <span className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Phone size={12} /> {borrower.phone}
              </span>
            </div>

            {borrower.altPhone && (
              <div className="detail-row">
                <span className="detail-label">Alternative Phone</span>
                <span className="detail-value">{borrower.altPhone}</span>
              </div>
            )}

            <div className="detail-row">
              <span className="detail-label">Area / Village</span>
              <span className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <MapPin size={12} /> {borrower.area || 'N/A'}
              </span>
            </div>

            {borrower.idNote && (
              <div className="detail-row">
                <span className="detail-label">ID Credentials</span>
                <span className="detail-value" style={{ fontSize: '0.85rem' }}>{borrower.idNote}</span>
              </div>
            )}

            <div className="detail-row">
              <span className="detail-label">Date Added</span>
              <span className="detail-value">{formatDateForDisplay(borrower.createdDate)}</span>
            </div>

            <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.5rem' }}>
                <BookOpen size={12} />
                <span>Notes & Remarks</span>
              </div>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                {borrower.notes || 'No general notes recorded.'}
              </p>
            </div>
          </div>

          {/* Account Metrics Summary card */}
          <div className="detail-section" style={{ backgroundColor: 'rgba(99, 102, 241, 0.05)', borderColor: 'var(--color-primary-glow)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--color-primary)' }}>Account Portfolio</h3>
            
            <div className="detail-row">
              <span className="detail-label">Total Amount Lent</span>
              <span className="detail-value">{formatCurrency(totalLent)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Total Collected</span>
              <span className="detail-value" style={{ color: 'var(--color-success)' }}>{formatCurrency(totalCollected)}</span>
            </div>

            <div className="detail-row" style={{ borderBottom: 'none' }}>
              <span className="detail-label">Outstanding Balance</span>
              <span className="detail-value" style={{ fontSize: '1.1rem', color: 'var(--text-primary)', fontWeight: 700 }}>
                {formatCurrency(outstandingBalance)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Archive Confirmation */}
      <ConfirmDialog
        isOpen={archiveConfirmOpen}
        title="Archive Borrower"
        message={`Are you sure you want to archive "${borrower.name}"? This will pause ability to issue new loans.`}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveConfirmOpen(false)}
        confirmText="Archive"
        cancelText="Cancel"
      />

      {/* Restore Confirmation */}
      <ConfirmDialog
        isOpen={restoreConfirmOpen}
        title="Restore Borrower"
        message={`Restore "${borrower.name}" to active status?`}
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreConfirmOpen(false)}
        confirmText="Restore"
        cancelText="Cancel"
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        title="DELETE BORROWER ACCOUNT?"
        isDanger={true}
        message={
          activeLoansCount > 0 ? (
            <span style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ color: 'var(--color-danger)', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <AlertTriangle size={16} /> WARNING: Active Loans Exist!
              </span>
              <span>Deleting this account will permanently delete all active loans and repayment schedules for this borrower. This is irreversible!</span>
            </span>
          ) : (
            `Are you sure you want to permanently delete "${borrower.name}"? All loan records and installment databases for this borrower will be lost.`
          )
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
        confirmText={activeLoansCount > 0 ? "Force Delete Everything" : "Delete Account"}
        cancelText="Cancel"
      />
    </div>
  );
}
