import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useLoanData } from '../context/LoanDataContext';
import { useToast } from '../context/ToastContext';
import { ArrowLeft, Calculator, Save, AlertCircle } from 'lucide-react';
import { 
  WEEKDAYS, 
  calculateFirstInstallmentDate, 
  generateInstallmentSchedule,
  formatCurrency, 
  formatDateForDisplay,
  addDays,
  addMonths
} from '../utils/loanUtils';

export default function AddLoan() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryBorrowerId = searchParams.get('borrowerId') || '';
  
  const { borrowers, addLoan } = useLoanData();
  const { addToast } = useToast();

  // Get active borrowers list
  const activeBorrowers = borrowers.filter(b => !b.archived);

  // States
  const [borrowerId, setBorrowerId] = useState(queryBorrowerId);
  const [principal, setPrincipal] = useState('');
  const [totalRepayment, setTotalRepayment] = useState('');
  
  // Format today's date YYYY-MM-DD safely
  const now = new Date();
  const utcToday = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const todayStr = utcToday.toISOString().split('T')[0];
  
  const [loanGivenDate, setLoanGivenDate] = useState(todayStr);
  const [repaymentWeekday, setRepaymentWeekday] = useState('Sunday');
  const [frequency, setFrequency] = useState('weekly');
  const [firstInstallmentDate, setFirstInstallmentDate] = useState('');
  const [notes, setNotes] = useState('');
  
  // Calculation mode state
  const [calcMode, setCalcMode] = useState('amount'); // amount, count
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [numInstallments, setNumInstallments] = useState('');
  
  // Generated Preview state
  const [previewSchedule, setPreviewSchedule] = useState([]);
  const [errors, setErrors] = useState({});

  // 1. Initially set repaymentWeekday to match loanGivenDate's day of week
  useEffect(() => {
    if (loanGivenDate) {
      const [year, month, day] = loanGivenDate.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      const dayIndex = date.getUTCDay();
      const matchedDayName = WEEKDAYS[dayIndex];
      setRepaymentWeekday(matchedDayName);
    }
  }, [loanGivenDate]);

  // 2. Automatically compute firstInstallmentDate when loanGivenDate, repaymentWeekday, or frequency changes
  useEffect(() => {
    if (loanGivenDate) {
      if (frequency === 'daily') {
        setFirstInstallmentDate(addDays(loanGivenDate, 1));
      } else if (frequency === 'monthly') {
        setFirstInstallmentDate(addMonths(loanGivenDate, 1));
      } else if (frequency === 'weekly' && repaymentWeekday) {
        const calculated = calculateFirstInstallmentDate(loanGivenDate, repaymentWeekday);
        setFirstInstallmentDate(calculated);
      }
    }
  }, [loanGivenDate, repaymentWeekday, frequency]);

  // 3. Re-calculate schedule preview whenever fields change
  useEffect(() => {
    const trVal = Number(totalRepayment);
    const mode = calcMode;
    const triggerVal = mode === 'amount' ? Number(installmentAmount) : Number(numInstallments);
    
    if (trVal > 0 && triggerVal > 0 && firstInstallmentDate) {
      const schedule = generateInstallmentSchedule(trVal, mode, triggerVal, firstInstallmentDate, 'preview', frequency);
      setPreviewSchedule(schedule);
    } else {
      setPreviewSchedule([]);
    }
  }, [totalRepayment, calcMode, installmentAmount, numInstallments, firstInstallmentDate, frequency]);

  const validate = () => {
    const errs = {};
    if (!borrowerId) errs.borrowerId = "Please select a borrower";
    
    const pVal = Number(principal);
    if (!principal || pVal <= 0) errs.principal = "Principal amount must be greater than zero";
    
    const trVal = Number(totalRepayment);
    if (!totalRepayment || trVal <= 0) {
      errs.totalRepayment = "Total repayment amount must be greater than zero";
    } else if (trVal < pVal) {
      errs.totalRepayment = "Total repayment amount cannot be less than the principal amount";
    }

    if (!firstInstallmentDate) {
      errs.firstInstallmentDate = "First installment date is required";
    } else if (firstInstallmentDate < loanGivenDate) {
      errs.firstInstallmentDate = "First installment date cannot be before the loan date";
    }

    if (calcMode === 'amount') {
      const instAmt = Number(installmentAmount);
      if (!installmentAmount || instAmt <= 0) {
        errs.installmentAmount = "Weekly installment amount must be greater than zero";
      } else if (instAmt > trVal) {
        errs.installmentAmount = "Installment amount cannot exceed the total repayment";
      }
    } else {
      const count = Number(numInstallments);
      if (!numInstallments || count <= 0) {
        errs.numInstallments = "Number of installments must be greater than zero";
      } else if (count > 100) {
        errs.numInstallments = "Installments cannot exceed 100 weeks";
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const pVal = Math.round(Number(principal));
    const trVal = Math.round(Number(totalRepayment));
    const mode = calcMode;
    const triggerVal = mode === 'amount' ? Math.round(Number(installmentAmount)) : Math.round(Number(numInstallments));

    // Generate actual installments schedule
    const schedule = generateInstallmentSchedule(trVal, mode, triggerVal, firstInstallmentDate, 'temp_id', frequency);

    // Create loan object details
    const actualWeeklyAmt = schedule[0]?.scheduledAmount || 0;
    const actualCount = schedule.length;

    const loanPayload = {
      borrowerId: borrowerId,
      principal: pVal,
      totalRepayment: trVal,
      loanGivenDate: loanGivenDate,
      weeklyInstallment: actualWeeklyAmt,
      numInstallments: actualCount,
      repaymentWeekday: frequency === 'weekly' ? repaymentWeekday : 'N/A',
      firstInstallmentDate: firstInstallmentDate,
      notes: notes.trim(),
      frequency: frequency
    };

    const newLoan = addLoan(loanPayload, schedule);
    addToast(`Loan of ${formatCurrency(trVal)} (principal: ${formatCurrency(pVal)}) created successfully.`, 'success');
    navigate(`/loan/${newLoan.id}`);
  };

  // Preview Summary
  const previewTotal = previewSchedule.reduce((sum, inst) => sum + inst.scheduledAmount, 0);

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button className="btn btn-secondary btn-icon" style={{ padding: '0.4rem' }} onClick={() => navigate(-1)}>
              <ArrowLeft size={16} />
            </button>
            <h1 className="page-title">Grant New Loan</h1>
          </div>
          <p className="page-subtitle" style={{ marginLeft: '2.5rem' }}>
            Grant weekly installment credit terms to an active borrower.
          </p>
        </div>
      </div>

      <div className="detail-grid">
        {/* Left Column - Form */}
        <div>
          <div className="card">
            <form onSubmit={handleSubmit}>
              
              <div className="form-group">
                <label className="form-label" htmlFor="borrower">Select Borrower *</label>
                {activeBorrowers.length === 0 ? (
                  <div style={{ padding: '0.5rem', color: 'var(--color-danger)', fontSize: '0.875rem' }}>
                    No active borrowers found! Please <Link to="/add-borrower" style={{ textDecoration: 'underline' }}>register a borrower</Link> first.
                  </div>
                ) : (
                  <select
                    id="borrower"
                    className="form-control"
                    value={borrowerId}
                    onChange={(e) => setBorrowerId(e.target.value)}
                  >
                    <option value="">-- Choose Borrower --</option>
                    {activeBorrowers.map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.phone})</option>
                    ))}
                  </select>
                )}
                {errors.borrowerId && <div className="error-message">{errors.borrowerId}</div>}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="principal">Principal Amount (₹) *</label>
                  <input
                    type="number"
                    id="principal"
                    className="form-control"
                    placeholder="e.g. 10000"
                    value={principal}
                    onChange={(e) => {
                      setPrincipal(e.target.value);
                      setTotalRepayment(e.target.value);
                    }}
                  />
                  {errors.principal && <div className="error-message">{errors.principal}</div>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="totalRepayment">Total Repayment Target (₹) *</label>
                  <input
                    type="number"
                    id="totalRepayment"
                    className="form-control"
                    placeholder="e.g. 12000"
                    value={totalRepayment}
                    onChange={(e) => setTotalRepayment(e.target.value)}
                  />
                  {errors.totalRepayment && <div className="error-message">{errors.totalRepayment}</div>}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="loanDate">Loan Given Date *</label>
                  <input
                    type="date"
                    id="loanDate"
                    className="form-control"
                    value={loanGivenDate}
                    onChange={(e) => setLoanGivenDate(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="frequency">Repayment Frequency *</label>
                  <select
                    id="frequency"
                    className="form-control"
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="weekday">Repayment Weekday</label>
                  <select
                    id="weekday"
                    className="form-control"
                    value={repaymentWeekday}
                    onChange={(e) => setRepaymentWeekday(e.target.value)}
                    disabled={frequency !== 'weekly'}
                  >
                    {WEEKDAYS.map(day => (
                      <option key={day} value={day}>{day}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="frequency">Repayment Frequency</label>
                  <input
                    type="text"
                    id="frequency"
                    className="form-control"
                    value="Weekly"
                    disabled
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="firstDate">First Installment Date *</label>
                  <input
                    type="date"
                    id="firstDate"
                    className="form-control"
                    value={firstInstallmentDate}
                    onChange={(e) => setFirstInstallmentDate(e.target.value)}
                  />
                  {errors.firstInstallmentDate && <div className="error-message">{errors.firstInstallmentDate}</div>}
                </div>
              </div>

              {/* Mode Selection */}
              <div className="form-group" style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <label className="form-label" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Calculation Mode</label>
                <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1rem', marginTop: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="calcMode"
                      value="amount"
                      checked={calcMode === 'amount'}
                      onChange={() => {
                        setCalcMode('amount');
                        setNumInstallments('');
                        setPreviewSchedule([]);
                      }}
                    />
                    <span>Enter Weekly Installment Amount</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="calcMode"
                      value="count"
                      checked={calcMode === 'count'}
                      onChange={() => {
                        setCalcMode('count');
                        setInstallmentAmount('');
                        setPreviewSchedule([]);
                      }}
                    />
                    <span>Enter Number of Weeks</span>
                  </label>
                </div>

                {calcMode === 'amount' ? (
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" htmlFor="instAmt">Weekly Installment Amount (₹) *</label>
                    <input
                      type="number"
                      id="instAmt"
                      className="form-control"
                      placeholder="e.g. 2000"
                      value={installmentAmount}
                      onChange={(e) => setInstallmentAmount(e.target.value)}
                    />
                    {errors.installmentAmount && <div className="error-message">{errors.installmentAmount}</div>}
                  </div>
                ) : (
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label" htmlFor="numInst">Number of Installments (weeks) *</label>
                    <input
                      type="number"
                      id="numInst"
                      className="form-control"
                      placeholder="e.g. 5"
                      value={numInstallments}
                      onChange={(e) => setNumInstallments(e.target.value)}
                    />
                    {errors.numInstallments && <div className="error-message">{errors.numInstallments}</div>}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="notes">Notes</label>
                <textarea
                  id="notes"
                  className="form-control"
                  placeholder="Notes about this loan account..."
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={activeBorrowers.length === 0}>
                  <Save size={18} />
                  <span>Grant Loan</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column - Preview */}
        <div>
          <div className="detail-section" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Calculator size={18} color="var(--color-primary)" />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Schedule Preview</h2>
            </div>

            {previewSchedule.length === 0 ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>
                Enter loan principal and weekly terms to preview the installment repayment schedule here.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                
                {/* Summary Box */}
                <div style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.9rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span>Number of Installments:</span>
                    <span style={{ fontWeight: 600 }}>{previewSchedule.length} weeks</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span>Installment Amount:</span>
                    <span style={{ fontWeight: 600 }}>{formatCurrency(previewSchedule[0]?.scheduledAmount)}</span>
                  </div>
                  {previewSchedule.length > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span>Final Adjusted Installment:</span>
                      <span style={{ fontWeight: 600 }}>{formatCurrency(previewSchedule[previewSchedule.length - 1]?.scheduledAmount)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '0.5rem', marginTop: '0.5rem', fontWeight: 700, color: 'var(--color-success)' }}>
                    <span>Total Repayment schedule:</span>
                    <span>{formatCurrency(previewTotal)}</span>
                  </div>
                </div>

                <div className="table-container" style={{ border: 'none', borderRadius: 0, margin: 0, boxShadow: 'none', maxHeight: '350px', overflowY: 'auto' }}>
                  <table className="data-table" style={{ fontSize: '0.85rem' }}>
                    <thead>
                      <tr>
                        <th>Installment #</th>
                        <th>Due Date</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewSchedule.map(inst => (
                        <tr key={inst.id}>
                          <td style={{ fontWeight: 600 }}>Week {inst.installmentNumber}</td>
                          <td>{formatDateForDisplay(inst.dueDate)}</td>
                          <td style={{ fontWeight: 700 }}>{formatCurrency(inst.scheduledAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                
                {previewTotal !== Number(totalRepayment) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--color-warning)', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                    <AlertCircle size={12} />
                    <span>Difference due to calculation rounding error! Check math.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
