import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLoanData } from '../context/LoanDataContext';
import { useToast } from '../context/ToastContext';
import { 
  ArrowLeft, 
  User, 
  Calendar, 
  CheckSquare, 
  Edit, 
  Undo2, 
  Info,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  Pause,
  XCircle,
  FileSpreadsheet
} from 'lucide-react';
import Badge from '../components/Badge';
import ConfirmDialog from '../components/ConfirmDialog';
import { 
  formatCurrency, 
  formatDateForDisplay, 
  calculateLoanSummaries,
  getOverdueDays
} from '../utils/loanUtils';

export default function LoanDetails() {
  const { id } = useParams();
  const { addToast } = useToast();
  
  const { 
    loans, 
    borrowers, 
    installments, 
    toggleInstallmentPaid,
    editInstallmentPayment,
    updateLoanStatus 
  } = useLoanData();

  // Find loan and borrower
  const loan = loans.find(l => l.id === id);
  const borrower = loan ? borrowers.find(b => b.id === loan.borrowerId) : null;
  const loanInstallments = installments.filter(inst => inst.loanId === id);

  // Timezone-safe calculations
  const now = new Date();
  const utcToday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const todayStr = utcToday.toISOString().split('T')[0];

  // States for confirmation dialogs
  const [toggleConfirmOpen, setToggleConfirmOpen] = useState(false);
  const [selectedInst, setSelectedInst] = useState(null);
  
  // States for editing payment notes / date
  const [editPaymentOpen, setEditPaymentOpen] = useState(false);
  const [editInstData, setEditInstData] = useState({
    id: '',
    paidAmount: '',
    paidDate: '',
    notes: ''
  });

  if (!loan || !borrower) {
    return (
      <div className="empty-state">
        <h3 className="empty-state-title">Loan Not Found</h3>
        <p>The requested loan account does not exist.</p>
        <Link to="/borrowers" className="btn btn-primary" style={{ marginTop: '1rem' }}>
          Back to Borrowers
        </Link>
      </div>
    );
  }

  // Calculate summaries dynamically
  const summaries = calculateLoanSummaries(loan.principal, loan.totalRepayment, loanInstallments, todayStr);

  // Handle checking/unchecking installment
  const handleCheckboxClick = (inst) => {
    setSelectedInst(inst);
    setToggleConfirmOpen(true);
  };

  const handleConfirmToggle = () => {
    if (selectedInst) {
      const newPaidState = !selectedInst.isPaid;
      
      // Safety check: Do not allow collected amount to exceed totalRepayment
      const repaymentLimit = loan.totalRepayment !== undefined && loan.totalRepayment !== null ? Number(loan.totalRepayment) : Number(loan.principal);
      if (newPaidState) {
        const potentialCollected = summaries.totalCollected + Number(selectedInst.scheduledAmount);
        if (potentialCollected > repaymentLimit) {
          addToast(`Cannot mark as paid. Total collected amount would exceed the loan repayment target of ${formatCurrency(repaymentLimit)}.`, 'error');
          setToggleConfirmOpen(false);
          setSelectedInst(null);
          return;
        }
      }

      toggleInstallmentPaid(
        selectedInst.id,
        loan.id,
        newPaidState,
        selectedInst.scheduledAmount,
        todayStr,
        newPaidState ? "Repayment marked paid" : ""
      );

      if (newPaidState) {
        addToast(`Installment #${selectedInst.installmentNumber} marked as paid.`, 'success');
      } else {
        addToast(`Payment for Installment #${selectedInst.installmentNumber} reverted.`, 'warning');
      }
    }
    setToggleConfirmOpen(false);
    setSelectedInst(null);
  };

  // Handle Edit Payment Dialog
  const handleEditPaymentClick = (inst) => {
    setEditInstData({
      id: inst.id,
      paidAmount: inst.paidAmount || inst.scheduledAmount,
      paidDate: inst.paidDate || todayStr,
      notes: inst.notes || ''
    });
    setEditPaymentOpen(true);
  };

  const handleSaveEditPayment = (e) => {
    e.preventDefault();
    
    // Safety check: make sure new paidAmount does not exceed principal limit
    const oldInst = loanInstallments.find(i => i.id === editInstData.id);
    const difference = Number(editInstData.paidAmount) - (oldInst?.paidAmount || 0);
    const potentialCollected = summaries.totalCollected + difference;

    const repaymentLimit = loan.totalRepayment !== undefined && loan.totalRepayment !== null ? Number(loan.totalRepayment) : Number(loan.principal);
    if (potentialCollected > repaymentLimit) {
      addToast(`Cannot update payment. Total collected would exceed the loan repayment target of ${formatCurrency(repaymentLimit)}.`, 'error');
      return;
    }

    editInstallmentPayment(
      editInstData.id,
      editInstData.paidAmount,
      editInstData.paidDate,
      editInstData.notes
    );

    addToast(`Payment details updated.`, 'success');
    setEditPaymentOpen(false);
  };

  // Status transitions
  const handleStatusChange = (status) => {
    updateLoanStatus(loan.id, status);
    addToast(`Loan status updated to ${status}.`, 'info');
  };

  // Installment Status calculation helper
  const getInstStatus = (inst) => {
    if (inst.isPaid) return 'Paid';
    if (inst.dueDate === todayStr) return 'Due Today';
    if (inst.dueDate < todayStr) return 'Overdue';
    return 'Upcoming';
  };

  return (
    <div>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link to={`/borrower/${borrower.id}`} className="btn btn-secondary btn-icon" style={{ padding: '0.4rem' }}>
              <ArrowLeft size={16} />
            </Link>
            <h1 className="page-title">Repayment Account Details</h1>
            <Badge status={loan.status} />
          </div>
          <p className="page-subtitle" style={{ marginLeft: '2.5rem' }}>
            Loan ID: <code>{loan.id}</code>
          </p>
        </div>

        {/* Change status buttons */}
        <div style={{ display: 'flex', gap: '0.5rem' }} className="no-print">
          {loan.status === 'paused' && (
            <button className="btn btn-success" onClick={() => handleStatusChange('active')}>
              <Play size={16} />
              <span>Resume Loan</span>
            </button>
          )}
          {loan.status === 'active' && (
            <button className="btn btn-secondary" onClick={() => handleStatusChange('paused')}>
              <Pause size={16} color="var(--color-paused)" />
              <span>Pause Loan</span>
            </button>
          )}
          {loan.status !== 'completed' && loan.status !== 'cancelled' && (
            <button className="btn btn-danger" onClick={() => handleStatusChange('cancelled')}>
              <XCircle size={16} />
              <span>Cancel Loan</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Card */}
      <div className="card" style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-secondary)' }}>Repayment Progress</span>
          <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-success)' }}>
            {summaries.progressPercentage}% Completed
          </span>
        </div>
        <div className="progress-container">
          <div className="progress-bar" style={{ width: `${summaries.progressPercentage}%` }} />
        </div>
      </div>

      <div className="detail-grid">
        
        {/* Left Column (Installments Schedule Table) */}
        <div>
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileSpreadsheet size={18} color="var(--color-primary)" />
                <span>Repayment Schedule Calendar</span>
              </h2>
            </div>

            <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="no-print" style={{ width: '50px', textAlign: 'center' }}>Pay</th>
                    <th>
                      {loan.frequency === 'daily' ? 'Day' :
                       loan.frequency === 'monthly' ? 'Month' :
                       'Week'}
                    </th>
                    <th>Due Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Paid Info</th>
                    <th className="no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loanInstallments.map(inst => {
                    const status = getInstStatus(inst);
                    
                    return (
                      <tr key={inst.id} style={{ opacity: loan.status === 'paused' || loan.status === 'cancelled' ? 0.75 : 1 }}>
                        <td className="no-print" style={{ textAlign: 'center' }}>
                          <div className="large-checkbox-container">
                            <input
                              type="checkbox"
                              className="large-checkbox"
                              checked={inst.isPaid}
                              onChange={() => handleCheckboxClick(inst)}
                              disabled={loan.status === 'cancelled'}
                              aria-label={`Mark installment ${inst.installmentNumber} as paid`}
                            />
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {loan.frequency === 'daily' ? `Day ${inst.installmentNumber}` : 
                           loan.frequency === 'monthly' ? `Month ${inst.installmentNumber}` : 
                           `Week ${inst.installmentNumber}`}
                        </td>
                        <td>{formatDateForDisplay(inst.dueDate)}</td>
                        <td style={{ fontWeight: 700 }}>{formatCurrency(inst.scheduledAmount)}</td>
                        <td>
                          <Badge status={status} />
                        </td>
                        <td>
                          {inst.isPaid ? (
                            <div>
                              <div style={{ fontWeight: 600, color: 'var(--color-success)' }}>
                                {formatCurrency(inst.paidAmount)}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                Date: {formatDateForDisplay(inst.paidDate)}
                              </div>
                              {inst.notes && (
                                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontStyle: 'italic', maxWidth: '150px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={inst.notes}>
                                  Note: {inst.notes}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>-</span>
                          )}
                        </td>
                        <td className="no-print">
                          {inst.isPaid && (
                            <button 
                              className="btn btn-secondary btn-icon" 
                              title="Edit Details"
                              onClick={() => handleEditPaymentClick(inst)}
                            >
                              <Edit size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column (Loan Stats) */}
        <div>
          <div className="detail-section">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.25rem' }}>Loan Account Info</h3>

            <div className="detail-row">
              <span className="detail-label">Borrower</span>
              <span className="detail-value">
                <Link to={`/borrower/${borrower.id}`} style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
                  {borrower.name}
                </Link>
              </span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Phone</span>
              <span className="detail-value">{borrower.phone}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Principal Loaned</span>
              <span className="detail-value">{formatCurrency(loan.principal)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Repayment Target</span>
              <span className="detail-value" style={{ fontWeight: 700 }}>{formatCurrency(loan.totalRepayment || loan.principal)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Repayment Frequency</span>
              <span className="detail-value" style={{ textTransform: 'capitalize' }}>{loan.frequency || 'weekly'}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Installment Amount</span>
              <span className="detail-value">{formatCurrency(loan.weeklyInstallment)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Total Installments</span>
              <span className="detail-value">
                {loan.numInstallments} {
                  loan.frequency === 'daily' ? 'days' :
                  loan.frequency === 'monthly' ? 'months' :
                  'weeks'
                }
              </span>
            </div>

            {(!loan.frequency || loan.frequency === 'weekly') && (
              <div className="detail-row">
                <span className="detail-label">Repayment Day</span>
                <span className="detail-value">{loan.repaymentWeekday}</span>
              </div>
            )}

            <div className="detail-row">
              <span className="detail-label">Issue Date</span>
              <span className="detail-value">{formatDateForDisplay(loan.loanGivenDate)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">First Due Date</span>
              <span className="detail-value">{formatDateForDisplay(loan.firstInstallmentDate)}</span>
            </div>

            {loan.notes && (
              <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ fontWeight: 600, fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.25rem' }}>
                  <Info size={12} />
                  <span>Loan Remarks</span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                  {loan.notes}
                </p>
              </div>
            )}
          </div>

          {/* Balance sheet summary card */}
          <div className="detail-section" style={{ backgroundColor: 'rgba(255, 255, 255, 0.02)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '1rem', color: 'var(--text-primary)' }}>Lending Balance Sheet</h3>
            
            <div className="detail-row">
              <span className="detail-label">Collected Amount</span>
              <span className="detail-value" style={{ color: 'var(--color-success)' }}>{formatCurrency(summaries.totalCollected)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Remaining Balance</span>
              <span className="detail-value">{formatCurrency(summaries.outstandingBalance)}</span>
            </div>

            <div className="detail-row">
              <span className="detail-label">Overdue Outstanding</span>
              <span className="detail-value" style={{ color: summaries.overdueAmount > 0 ? 'var(--color-danger)' : 'var(--text-primary)' }}>
                {formatCurrency(summaries.overdueAmount)}
              </span>
            </div>

            <div className="detail-row">
              <span className="detail-label">
                {loan.frequency === 'daily' ? 'Days' :
                 loan.frequency === 'monthly' ? 'Months' :
                 'Weeks'} Paid / Remaining
              </span>
              <span className="detail-value">
                {summaries.completedInstallments} <span style={{ color: 'var(--text-muted)' }}>/ {summaries.remainingInstallments}</span>
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Toggle Repayment Payment Checkbox Confirmation */}
      <ConfirmDialog
        isOpen={toggleConfirmOpen}
        title={selectedInst?.isPaid ? "Undo Repayment Record?" : "Record Repayment Payment?"}
        message={
          selectedInst?.isPaid 
            ? `Are you sure you want to revert ${loan.frequency === 'daily' ? 'Day' : loan.frequency === 'monthly' ? 'Month' : 'Week'} #${selectedInst.installmentNumber} payment status back to UNPAID for ${borrower.name}? This will decrease the total collected amount.`
            : `Are you sure you want to mark ${loan.frequency === 'daily' ? 'Day' : loan.frequency === 'monthly' ? 'Month' : 'Week'} #${selectedInst?.installmentNumber} installment of ${formatCurrency(selectedInst?.scheduledAmount)} for ${borrower.name} as PAID?`
        }
        onConfirm={handleConfirmToggle}
        onCancel={() => {
          setToggleConfirmOpen(false);
          setSelectedInst(null);
        }}
        confirmText={selectedInst?.isPaid ? "Revert Payment" : "Confirm Paid"}
        cancelText="Cancel"
      />

      {/* Edit Payment Details dialog */}
      {editPaymentOpen && (
        <div className="dialog-overlay" onClick={() => setEditPaymentOpen(false)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3 className="dialog-title">Edit Payment Details</h3>
            <form onSubmit={handleSaveEditPayment}>
              <div className="form-group">
                <label className="form-label" htmlFor="editPaidAmt">Paid Amount (₹)</label>
                <input
                  type="number"
                  id="editPaidAmt"
                  className="form-control"
                  value={editInstData.paidAmount}
                  onChange={(e) => setEditInstData({ ...editInstData, paidAmount: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="editPaidDate">Paid Date</label>
                <input
                  type="date"
                  id="editPaidDate"
                  className="form-control"
                  value={editInstData.paidDate}
                  onChange={(e) => setEditInstData({ ...editInstData, paidDate: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="editPaidNotes">Payment Notes</label>
                <textarea
                  id="editPaidNotes"
                  className="form-control"
                  placeholder="e.g. Paid in cash / online GPay"
                  value={editInstData.notes}
                  onChange={(e) => setEditInstData({ ...editInstData, notes: e.target.value })}
                  rows={2}
                />
              </div>

              <div className="dialog-actions" style={{ marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditPaymentOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
