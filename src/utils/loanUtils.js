// Weekly Loan Installment Management Utilities - Timezone-safe and Decimal-safe

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Parses YYYY-MM-DD and adds days, returning YYYY-MM-DD
 */
export function addDays(dateStr, days) {
  const [year, month, day] = dateStr.split('-').map(Number);
  // Using UTC to avoid DST or local timezone issues
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD and adds months, returning YYYY-MM-DD
 */
export function addMonths(dateStr, months) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day));
  
  // Handle overflow (e.g. Jan 31 + 1 month can become March 3rd if Feb has 28 days)
  if (date.getUTCDate() !== day) {
    date.setUTCDate(0); // Go to last day of previous month
  }
  
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Formats YYYY-MM-DD to DD-MM-YYYY
 */
export function formatDateForDisplay(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${day}-${month}-${year}`;
}

/**
 * Returns weekday index (0-6)
 */
export function getWeekdayIndex(dayName) {
  return WEEKDAYS.indexOf(dayName);
}

/**
 * Calculates the next matching weekday date from a starting date
 * If start date falls on the same weekday, it moves to the next week (7 days later)
 */
export function calculateFirstInstallmentDate(loanDateStr, repaymentWeekday) {
  const [year, month, day] = loanDateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const startDay = date.getUTCDay(); // 0-6
  const targetDay = getWeekdayIndex(repaymentWeekday);
  
  let daysDiff = (targetDay - startDay + 7) % 7;
  if (daysDiff === 0) {
    daysDiff = 7; // Must start from the NEXT week
  }
  
  return addDays(loanDateStr, daysDiff);
}

/**
 * Calculates the number of overdue days between a due date and today
 */
export function getOverdueDays(dueDateStr, todayStr) {
  if (dueDateStr >= todayStr) return 0;
  const [y1, m1, d1] = dueDateStr.split('-').map(Number);
  const [y2, m2, d2] = todayStr.split('-').map(Number);
  
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  const diffTime = t2 - t1;
  return diffTime > 0 ? Math.floor(diffTime / (1000 * 60 * 60 * 24)) : 0;
}

/**
 * Format currency in Indian Rupees (INR)
 */
export function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(amount);
}

/**
 * Generates an installment schedule based on repayment target amount and calculation mode
 */
export function generateInstallmentSchedule(repaymentAmount, mode, amountOrNum, firstInstallmentDateStr, loanId, frequency = 'weekly') {
  const repaymentVal = Math.round(Number(repaymentAmount));
  const value = Number(amountOrNum);
  
  if (repaymentVal <= 0 || value <= 0) return [];
  
  let numInstallments = 0;
  let installmentAmount = 0;
  
  if (mode === 'amount') {
    installmentAmount = Math.round(value);
    numInstallments = Math.ceil(repaymentVal / installmentAmount);
  } else {
    numInstallments = Math.round(value);
    installmentAmount = Math.floor(repaymentVal / numInstallments);
  }
  
  if (numInstallments <= 0 || installmentAmount <= 0) return [];
  
  const schedule = [];
  let remainingRepayment = repaymentVal;
  
  for (let i = 0; i < numInstallments; i++) {
    const isLast = (i === numInstallments - 1);
    let scheduledAmount = installmentAmount;
    
    if (isLast) {
      // Adjust final installment to match target repayment exactly
      scheduledAmount = remainingRepayment;
    } else {
      remainingRepayment -= installmentAmount;
    }
    
    let dueDate = firstInstallmentDateStr;
    if (frequency === 'daily') {
      dueDate = addDays(firstInstallmentDateStr, i);
    } else if (frequency === 'monthly') {
      dueDate = addMonths(firstInstallmentDateStr, i);
    } else {
      // default weekly
      dueDate = addDays(firstInstallmentDateStr, i * 7);
    }
    
    schedule.push({
      id: `${loanId}_inst_${i + 1}`,
      loanId: loanId,
      installmentNumber: i + 1,
      dueDate: dueDate,
      scheduledAmount: scheduledAmount,
      isPaid: false,
      paidAmount: 0,
      paidDate: null,
      notes: ""
    });
  }
  
  return schedule;
}

/**
 * Summary calculations for a loan and its installments
 */
export function calculateLoanSummaries(principal, totalRepayment, installments, todayStr) {
  const principalVal = Number(principal);
  
  let targetRepayment = principalVal;
  let instList = installments;
  let dateToday = todayStr;
  
  // If only 3 arguments are passed, then the second argument is the installments array
  if (Array.isArray(totalRepayment)) {
    instList = totalRepayment;
    dateToday = installments;
    targetRepayment = principalVal;
  } else {
    targetRepayment = totalRepayment !== undefined && totalRepayment !== null ? Number(totalRepayment) : principalVal;
  }
  
  let totalCollected = 0;
  let overdueAmount = 0;
  let remainingInstallments = 0;
  let completedInstallments = 0;
  
  if (Array.isArray(instList)) {
    instList.forEach(inst => {
      if (inst.isPaid) {
        totalCollected += Number(inst.paidAmount);
        completedInstallments++;
      } else {
        remainingInstallments++;
        if (inst.dueDate < dateToday) {
          overdueAmount += Number(inst.scheduledAmount);
        }
      }
    });
  }
  
  const outstandingBalance = Math.max(0, targetRepayment - totalCollected);
  const progressPercentage = targetRepayment > 0 ? Math.round((totalCollected / targetRepayment) * 100) : 0;
  
  return {
    totalCollected,
    outstandingBalance,
    overdueAmount,
    remainingInstallments,
    completedInstallments,
    progressPercentage
  };
}
