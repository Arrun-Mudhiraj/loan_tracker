import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLoanData } from '../context/LoanDataContext';
import { useToast } from '../context/ToastContext';
import { 
  TrendingUp, 
  CheckCircle2, 
  AlertTriangle, 
  Calendar, 
  Users, 
  Coins, 
  AlertCircle,
  Clock,
  ArrowRight,
  Phone
} from 'lucide-react';
import StatCard from '../components/StatCard';
import ConfirmDialog from '../components/ConfirmDialog';
import Badge from '../components/Badge';
import { formatCurrency, formatDateForDisplay, getOverdueDays } from '../utils/loanUtils';

export default function Dashboard() {
  const { 
    borrowers, 
    loans, 
    installments, 
    toggleInstallmentPaid,
    loadSampleData,
    resetAllData
  } = useLoanData();

  const { addToast } = useToast();

  // State for Confirmation Dialog
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [selectedInst, setSelectedInst] = useState(null);

  // Timezone-safe calculations
  const now = new Date();
  const utcToday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const todayStr = utcToday.toISOString().split('T')[0];

  const dayOfWeek = utcToday.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  
  const startOfWeek = new Date(utcToday);
  startOfWeek.setUTCDate(utcToday.getUTCDate() + diffToMonday);
  
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setUTCDate(startOfWeek.getUTCDate() + 6);
  
  const startOfNextWeek = new Date(startOfWeek);
  startOfNextWeek.setUTCDate(startOfWeek.getUTCDate() + 7);
  
  const endOfNextWeek = new Date(startOfNextWeek);
  endOfNextWeek.setUTCDate(startOfNextWeek.getUTCDate() + 6);

  const startOfWeekStr = startOfWeek.toISOString().split('T')[0];
  const endOfWeekStr = endOfWeek.toISOString().split('T')[0];
  const startOfNextWeekStr = startOfNextWeek.toISOString().split('T')[0];
  const endOfNextWeekStr = endOfNextWeek.toISOString().split('T')[0];

  // Helper Maps
  const borrowerMap = borrowers.reduce((acc, b) => {
    acc[b.id] = b;
    return acc;
  }, {});

  const loanMap = loans.reduce((acc, l) => {
    acc[l.id] = l;
    return acc;
  }, {});

  // Summary Metrics calculations
  let totalLent = 0;
  let totalRepayments = 0;
  let totalCollected = 0;
  let totalOverdue = 0;

  loans.forEach(loan => {
    if (loan.status !== 'cancelled') {
      totalLent += Number(loan.principal);
      totalRepayments += Number(loan.totalRepayment !== undefined && loan.totalRepayment !== null ? loan.totalRepayment : loan.principal);
    }
  });

  installments.forEach(inst => {
    const loan = loanMap[inst.loanId];
    if (!loan || loan.status === 'cancelled') return;

    if (inst.isPaid) {
      totalCollected += Number(inst.paidAmount);
    } else if (inst.dueDate < todayStr && loan.status !== 'paused') {
      totalOverdue += Number(inst.scheduledAmount);
    }
  });

  const outstandingBalance = Math.max(0, totalRepayments - totalCollected);

  // Active / Completed counts
  const activeBorrowers = borrowers.filter(b => !b.archived).length;
  const activeLoans = loans.filter(l => l.status === 'active').length;
  const completedLoans = loans.filter(l => l.status === 'completed').length;

  // Filter Installments
  const overdueInsts = [];
  const dueTodayInsts = [];
  const dueThisWeekInsts = [];
  const dueNextWeekInsts = [];
  const recentPayments = [];

  installments.forEach(inst => {
    const loan = loanMap[inst.loanId];
    if (!loan || loan.status === 'cancelled') return;
    const borrower = borrowerMap[loan.borrowerId];
    if (!borrower) return;

    const enriched = {
      ...inst,
      borrowerName: borrower.name,
      borrowerPhone: borrower.phone,
      loanPrincipal: loan.principal,
      status: loan.status
    };

    if (inst.isPaid) {
      recentPayments.push(enriched);
    } else {
      if (inst.dueDate < todayStr) {
        if (loan.status !== 'paused') {
          overdueInsts.push(enriched);
        }
      } else if (inst.dueDate === todayStr) {
        dueTodayInsts.push(enriched);
      } else if (inst.dueDate >= startOfWeekStr && inst.dueDate <= endOfWeekStr) {
        dueThisWeekInsts.push(enriched);
      } else if (inst.dueDate >= startOfNextWeekStr && inst.dueDate <= endOfNextWeekStr) {
        dueNextWeekInsts.push(enriched);
      }
    }
  });

  // Sort lists
  overdueInsts.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  dueTodayInsts.sort((a, b) => a.borrowerName.localeCompare(b.borrowerName));
  dueThisWeekInsts.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  dueNextWeekInsts.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  
  // Recent payments sorted by paidDate desc
  recentPayments.sort((a, b) => (b.paidDate || '').localeCompare(a.paidDate || ''));
  const limitedRecentPayments = recentPayments.slice(0, 5);

  const totalOverdueCount = overdueInsts.length;

  // Trigger Pay Installment Confirm
  const handleMarkPaidClick = (inst) => {
    setSelectedInst(inst);
    setConfirmPayOpen(true);
  };

  const handleConfirmPay = () => {
    if (selectedInst) {
      toggleInstallmentPaid(
        selectedInst.id, 
        selectedInst.loanId, 
        true, 
        selectedInst.scheduledAmount, 
        todayStr,
        "Marked paid from Dashboard"
      );
      addToast(`Successfully marked Installment #${selectedInst.installmentNumber} for ${selectedInst.borrowerName} as PAID.`, 'success');
    }
    setConfirmPayOpen(false);
    setSelectedInst(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Welcome back! Here is your loan portfolio overview.</p>
        </div>
        
        {borrowers.length === 0 && (
          <div style={{ display: 'flex', gap: '0.75rem' }} className="no-print">
            <button className="btn btn-primary" onClick={loadSampleData}>
              ⚡ Load Sample Data
            </button>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="card-grid">
        <StatCard label="Total Amount Lent" value={formatCurrency(totalLent)} icon={Coins} colorClass="text-indigo" />
        <StatCard label="Total Collected" value={formatCurrency(totalCollected)} icon={CheckCircle2} colorClass="text-emerald" />
        <StatCard label="Outstanding Balance" value={formatCurrency(outstandingBalance)} icon={Clock} colorClass="text-cyan" />
        <StatCard label="Total Overdue Amount" value={formatCurrency(totalOverdue)} icon={AlertTriangle} colorClass="text-rose" />
      </div>

      {/* Secondary metrics grid */}
      <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', marginBottom: '2.5rem' }}>
        <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
          <div className="stat-label">Overdue Installments</div>
          <div className="stat-value" style={{ color: totalOverdueCount > 0 ? 'var(--color-danger)' : 'var(--text-primary)' }}>
            {totalOverdueCount}
          </div>
        </div>
        <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
          <div className="stat-label">Active Borrowers</div>
          <div className="stat-value">{activeBorrowers}</div>
        </div>
        <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
          <div className="stat-label">Active Loans</div>
          <div className="stat-value" style={{ color: 'var(--color-primary)' }}>{activeLoans}</div>
        </div>
        <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
          <div className="stat-label">Completed Loans</div>
          <div className="stat-value" style={{ color: 'var(--color-success)' }}>{completedLoans}</div>
        </div>
      </div>

      {/* Main Lists Section */}
      <div className="detail-grid" style={{ gap: '2rem' }}>
        
        {/* Left Column (Lists) */}
        <div>
          {/* Overdue Installments */}
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle color="var(--color-danger)" size={18} />
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Overdue Installments ({overdueInsts.length})</h2>
              </div>
            </div>

            {overdueInsts.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No overdue installments. Great job!
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Borrower</th>
                      <th>Due Date</th>
                      <th>Amount</th>
                      <th>Overdue</th>
                      <th className="no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overdueInsts.map(inst => (
                      <tr key={inst.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            <Link to={`/borrower/${inst.borrowerId}`} style={{ color: 'var(--color-primary)' }}>
                              {inst.borrowerName}
                            </Link>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Phone size={10} /> {inst.borrowerPhone}
                          </div>
                        </td>
                        <td>{formatDateForDisplay(inst.dueDate)}</td>
                        <td style={{ fontWeight: 600 }}>{formatCurrency(inst.scheduledAmount)}</td>
                        <td>
                          <Badge status="overdue" text={`${getOverdueDays(inst.dueDate, todayStr)} days`} />
                        </td>
                        <td className="no-print">
                          <button 
                            className="btn btn-success" 
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                            onClick={() => handleMarkPaidClick(inst)}
                          >
                            Mark Paid
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Due Today */}
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Due Today ({dueTodayInsts.length})</h2>
            </div>
            {dueTodayInsts.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No installments due today.
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Borrower</th>
                      <th>Amount</th>
                      <th className="no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dueTodayInsts.map(inst => (
                      <tr key={inst.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            <Link to={`/borrower/${inst.borrowerId}`} style={{ color: 'var(--color-primary)' }}>
                              {inst.borrowerName}
                            </Link>
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{formatCurrency(inst.scheduledAmount)}</td>
                        <td className="no-print">
                          <button 
                            className="btn btn-success" 
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                            onClick={() => handleMarkPaidClick(inst)}
                          >
                            Mark Paid
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Due This Week */}
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Due This Week ({dueThisWeekInsts.length})</h2>
            </div>
            {dueThisWeekInsts.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No unpaid installments remaining this week.
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Borrower</th>
                      <th>Due Date</th>
                      <th>Amount</th>
                      <th className="no-print">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dueThisWeekInsts.map(inst => (
                      <tr key={inst.id}>
                        <td>
                          <Link to={`/borrower/${inst.borrowerId}`} style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
                            {inst.borrowerName}
                          </Link>
                        </td>
                        <td>{formatDateForDisplay(inst.dueDate)}</td>
                        <td style={{ fontWeight: 600 }}>{formatCurrency(inst.scheduledAmount)}</td>
                        <td className="no-print">
                          <button 
                            className="btn btn-success" 
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                            onClick={() => handleMarkPaidClick(inst)}
                          >
                            Mark Paid
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (Upcoming / Recent Payments) */}
        <div>
          {/* Due Next Week */}
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Next Week ({dueNextWeekInsts.length})</h2>
            </div>
            {dueNextWeekInsts.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No installments next week.
              </div>
            ) : (
              <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {dueNextWeekInsts.slice(0, 5).map(inst => (
                  <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{inst.borrowerName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Due: {formatDateForDisplay(inst.dueDate)}</div>
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{formatCurrency(inst.scheduledAmount)}</div>
                  </div>
                ))}
                {dueNextWeekInsts.length > 5 && (
                  <div style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    And {dueNextWeekInsts.length - 5} more...
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Recent Payments */}
          <div className="detail-section" style={{ padding: '1.5rem 0' }}>
            <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Recent Payments</h2>
            </div>
            {limitedRecentPayments.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No payments collected yet.
              </div>
            ) : (
              <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {limitedRecentPayments.map(inst => (
                  <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', backgroundColor: 'var(--color-success-bg)', border: '1px solid var(--color-success-border)', borderRadius: 'var(--radius-md)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{inst.borrowerName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Paid: {formatDateForDisplay(inst.paidDate)}</div>
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--color-success)' }}>+{formatCurrency(inst.paidAmount)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmPayOpen}
        title="Confirm Payment"
        message={`Are you sure you want to mark this weekly installment of ${formatCurrency(selectedInst?.scheduledAmount)} for ${selectedInst?.borrowerName} as PAID today?`}
        onConfirm={handleConfirmPay}
        onCancel={() => {
          setConfirmPayOpen(false);
          setSelectedInst(null);
        }}
        confirmText="Yes, Paid"
        cancelText="No, Cancel"
      />
    </div>
  );
}
