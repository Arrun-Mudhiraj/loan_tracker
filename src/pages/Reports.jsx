import React, { useMemo } from 'react';
import { useLoanData } from '../context/LoanDataContext';
import SVGLightweightChart from '../components/SVGLightweightChart';
import Badge from '../components/Badge';
import { formatCurrency, formatDateForDisplay } from '../utils/loanUtils';
import { Coins, CheckCircle, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';
import StatCard from '../components/StatCard';

export default function Reports() {
  const { loans, borrowers, installments } = useLoanData();

  // Helper Maps
  const borrowerMap = useMemo(() => {
    return borrowers.reduce((acc, b) => {
      acc[b.id] = b;
      return acc;
    }, {});
  }, [borrowers]);

  const loanMap = useMemo(() => {
    return loans.reduce((acc, l) => {
      acc[l.id] = l;
      return acc;
    }, {});
  }, [loans]);

  // Overall sums
  const stats = useMemo(() => {
    let lent = 0;
    let totalRepayments = 0;
    let collected = 0;
    let overdue = 0;
    let active = 0;
    let completed = 0;

    // Get current date YYYY-MM-DD
    const now = new Date();
    const utcToday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const todayStr = utcToday.toISOString().split('T')[0];

    loans.forEach(l => {
      if (l.status === 'cancelled') return;
      lent += Number(l.principal);
      totalRepayments += Number(l.totalRepayment !== undefined && l.totalRepayment !== null ? l.totalRepayment : l.principal);
      if (l.status === 'active') active++;
      if (l.status === 'completed') completed++;
    });

    installments.forEach(inst => {
      const l = loanMap[inst.loanId];
      if (!l || l.status === 'cancelled') return;

      if (inst.isPaid) {
        collected += Number(inst.paidAmount);
      } else if (inst.dueDate < todayStr && l.status !== 'paused') {
        overdue += Number(inst.scheduledAmount);
      }
    });

    const outstanding = Math.max(0, totalRepayments - collected);

    return {
      totalLent: lent,
      totalCollected: collected,
      totalOutstanding: outstanding,
      totalOverdue: overdue,
      activeLoansCount: active,
      completedLoansCount: completed
    };
  }, [loans, installments, loanMap]);

  // 1. Weekly Expected vs Actual Collection Chart Data
  const weeklyChartData = useMemo(() => {
    const weekGroups = {};

    installments.forEach(inst => {
      const l = loanMap[inst.loanId];
      if (!l || l.status === 'cancelled') return;

      // Group by Monday date of the installment week
      const [year, month, day] = inst.dueDate.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      const dayIndex = date.getUTCDay();
      const diffToMonday = dayIndex === 0 ? -6 : 1 - dayIndex;
      date.setUTCDate(date.getUTCDate() + diffToMonday);
      const mondayStr = date.toISOString().split('T')[0];

      if (!weekGroups[mondayStr]) {
        weekGroups[mondayStr] = { expected: 0, actual: 0 };
      }

      weekGroups[mondayStr].expected += Number(inst.scheduledAmount);
      if (inst.isPaid) {
        weekGroups[mondayStr].actual += Number(inst.paidAmount);
      }
    });

    // Convert to sorted list and pick latest 6 weeks
    const sortedWeeks = Object.keys(weekGroups)
      .sort((a, b) => a.localeCompare(b))
      .map(monday => {
        const parts = monday.split('-');
        const label = `${parts[2]}/${parts[1]}`; // DD/MM format
        return {
          week: label,
          expected: weekGroups[monday].expected,
          actualCollected: weekGroups[monday].actual
        };
      });

    return sortedWeeks.slice(-8); // latest 8 weeks
  }, [installments, loanMap]);

  // 2. Borrower Wise Balances
  const borrowerBalances = useMemo(() => {
    const balances = {};

    borrowers.forEach(b => {
      balances[b.id] = {
        name: b.name,
        phone: b.phone,
        totalLent: 0,
        totalRepayments: 0,
        totalCollected: 0,
        outstanding: 0,
        archived: b.archived
      };
    });

    loans.forEach(l => {
      if (l.status === 'cancelled') return;
      if (balances[l.borrowerId]) {
        balances[l.borrowerId].totalLent += Number(l.principal);
        balances[l.borrowerId].totalRepayments += Number(l.totalRepayment !== undefined && l.totalRepayment !== null ? l.totalRepayment : l.principal);
      }
    });

    installments.forEach(inst => {
      const l = loanMap[inst.loanId];
      if (!l || l.status === 'cancelled') return;

      if (inst.isPaid && balances[l.borrowerId]) {
        balances[l.borrowerId].totalCollected += Number(inst.paidAmount);
      }
    });

    // Calculate outstanding and convert to list
    return Object.values(balances).map(item => {
      item.outstanding = Math.max(0, item.totalRepayments - item.totalCollected);
      return item;
    }).sort((a, b) => b.outstanding - a.outstanding); // Sort by highest outstanding balance
  }, [borrowers, loans, installments, loanMap]);

  // 3. Loan Wise Balances
  const loanBalances = useMemo(() => {
    const list = loans.filter(l => l.status !== 'cancelled').map(l => {
      const b = borrowerMap[l.borrowerId];
      const bName = b ? b.name : 'Unknown';
      
      const loanInsts = installments.filter(inst => inst.loanId === l.id);
      let collected = 0;
      loanInsts.forEach(inst => {
        if (inst.isPaid) collected += Number(inst.paidAmount);
      });

      const targetRepayment = l.totalRepayment !== undefined && l.totalRepayment !== null ? Number(l.totalRepayment) : Number(l.principal);
      const outstanding = Math.max(0, targetRepayment - collected);

      return {
        id: l.id,
        borrowerName: bName,
        principal: l.principal,
        totalRepayment: targetRepayment,
        collected: collected,
        outstanding: outstanding,
        status: l.status,
        dateGiven: l.loanGivenDate
      };
    });

    return list.sort((a, b) => b.outstanding - a.outstanding);
  }, [loans, borrowerMap, installments]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Portfolio Analysis</h1>
          <p className="page-subtitle">Detailed summaries, charts, and lists of your lending business.</p>
        </div>
        <button className="btn btn-secondary no-print" onClick={() => window.print()}>
          🖨️ Print Report
        </button>
      </div>

      {/* Stats Cards */}
      <div className="card-grid">
        <StatCard label="Total Capital Lent" value={formatCurrency(stats.totalLent)} icon={Coins} colorClass="text-indigo" />
        <StatCard label="Total Collected" value={formatCurrency(stats.totalCollected)} icon={CheckCircle} colorClass="text-emerald" />
        <StatCard label="Capital Outstanding" value={formatCurrency(stats.totalOutstanding)} icon={Clock} colorClass="text-cyan" />
        <StatCard label="Capital Overdue" value={formatCurrency(stats.totalOverdue)} icon={AlertTriangle} colorClass="text-rose" />
      </div>

      {/* Chart expected vs collected */}
      <div className="detail-section" style={{ padding: '1.5rem' }}>
        <SVGLightweightChart 
          data={weeklyChartData}
          title="Weekly Collections: Expected vs Actual Collected (₹)"
          xKey="week"
          yKeys={['expected', 'actualCollected']}
        />
      </div>

      <div className="detail-grid">
        {/* Borrower Wise Summary Table */}
        <div className="detail-section" style={{ padding: '1.5rem 0' }}>
          <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Borrower-Wise Balance Sheet</h2>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
            <table className="data-table" style={{ fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Borrower</th>
                  <th>Lent</th>
                  <th>Collected</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {borrowerBalances.slice(0, 10).map((b, idx) => (
                  <tr key={idx}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{b.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{b.phone}</div>
                    </td>
                    <td>{formatCurrency(b.totalLent)}</td>
                    <td style={{ color: 'var(--color-success)', fontWeight: 500 }}>{formatCurrency(b.totalCollected)}</td>
                    <td style={{ fontWeight: 700, color: b.outstanding > 0 ? 'var(--color-primary)' : 'var(--text-muted)' }}>
                      {formatCurrency(b.outstanding)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Loan Wise Summary Table */}
        <div className="detail-section" style={{ padding: '1.5rem 0' }}>
          <div style={{ padding: '0 1.5rem 1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Loan-Wise Ledger Summary</h2>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none' }}>
            <table className="data-table" style={{ fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Borrower / Date</th>
                  <th>Lent</th>
                  <th>Balance</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loanBalances.slice(0, 10).map((l, idx) => (
                  <tr key={idx}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{l.borrowerName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        Given: {formatDateForDisplay(l.dateGiven)}
                      </div>
                    </td>
                    <td>{formatCurrency(l.principal)}</td>
                    <td style={{ fontWeight: 700 }}>{formatCurrency(l.outstanding)}</td>
                    <td>
                      <Badge status={l.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
