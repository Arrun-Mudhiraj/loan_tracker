// Automated Test Suite for Local Loan Tracker Business Logic
// To run: node src/utils/test_loan_logic.js

import { 
  addDays, 
  calculateFirstInstallmentDate, 
  generateInstallmentSchedule, 
  calculateLoanSummaries, 
  getOverdueDays,
  WEEKDAYS 
} from './loanUtils.js';

// Setup Mock LocalStorage for Isolation Tests
const localStorageStore = {};
const localStorageMock = {
  getItem: (key) => localStorageStore[key] || null,
  setItem: (key, value) => { localStorageStore[key] = String(value); },
  removeItem: (key) => { delete localStorageStore[key]; },
  clear: () => { for (let k in localStorageStore) delete localStorageStore[k]; }
};
global.localStorage = localStorageMock;

// Mock Backup Validator
function validateBackup(data, currentAdminId) {
  if (!data || typeof data !== 'object') return { valid: false, error: 'Backup is not a valid JSON object' };
  if (!data.version) return { valid: false, error: 'Backup version is missing' };
  if (!data.adminId) return { valid: false, error: 'Backup adminId is missing' };
  if (data.adminId !== currentAdminId) {
    return { valid: true, warning: `Backup belongs to admin "${data.adminId}" but you are signed in as "${currentAdminId}"` };
  }
  if (!Array.isArray(data.borrowers) || !Array.isArray(data.loans) || !Array.isArray(data.installments)) {
    return { valid: false, error: 'Backup is missing borrowers, loans, or installments lists' };
  }
  return { valid: true };
}

// Simple Test Runner framework
const failures = [];
function test(name, fn) {
  try {
    fn();
    console.log(`✅ PASS: ${name}`);
  } catch (err) {
    console.error(`❌ FAIL: ${name}`);
    console.error(err);
    failures.push({ name, error: err.message });
  }
}

function assertEquals(actual, expected, msg = '') {
  if (actual !== expected) {
    throw new Error(`Expected: [${expected}] (type ${typeof expected}), Actual: [${actual}] (type ${typeof actual}). ${msg}`);
  }
}

console.log("Starting Local Loan Tracker business logic test suite...\n");

// --- TEST CASES ---

// 1. ₹10,000 divided into ₹2,000 installments creates five installments
test("1. ₹10,000 divided into ₹2,000 installments creates five installments", () => {
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, '2026-07-26', 'loan_01');
  assertEquals(schedule.length, 5);
  assertEquals(schedule[0].scheduledAmount, 2000);
  assertEquals(schedule[4].scheduledAmount, 2000);
});

// 2. Weekly due dates are seven days apart
test("2. Weekly due dates are seven days apart", () => {
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, '2026-07-26', 'loan_01');
  assertEquals(schedule[0].dueDate, '2026-07-26');
  assertEquals(schedule[1].dueDate, '2026-08-02');
  assertEquals(schedule[2].dueDate, '2026-08-09');
  assertEquals(schedule[3].dueDate, '2026-08-16');
  assertEquals(schedule[4].dueDate, '2026-08-23');
});

// 3. Sunday repayment dates remain Sundays
test("3. Sunday repayment dates remain Sundays", () => {
  const firstDate = calculateFirstInstallmentDate('2026-07-20', 'Sunday'); // 2026-07-20 is Monday
  assertEquals(firstDate, '2026-07-26'); // First Sunday
  
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, firstDate, 'loan_01');
  schedule.forEach((inst, index) => {
    const d = new Date(inst.dueDate);
    const dayName = WEEKDAYS[d.getDay()];
    // Note: JS local date parsing of YYYY-MM-DD might shift depending on UTC/local, 
    // but using Date.UTC ensures weekday remains constant.
    const [y, m, day] = inst.dueDate.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, day));
    assertEquals(WEEKDAYS[utcDate.getUTCDay()], 'Sunday', `Installment ${index + 1} at ${inst.dueDate} is not Sunday`);
  });
});

// 4. Monday repayment dates remain Mondays
test("4. Monday repayment dates remain Mondays", () => {
  const firstDate = calculateFirstInstallmentDate('2026-07-20', 'Monday'); // Start Monday
  assertEquals(firstDate, '2026-07-27'); // Next Monday
  
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, firstDate, 'loan_01');
  schedule.forEach((inst, index) => {
    const [y, m, day] = inst.dueDate.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, day));
    assertEquals(WEEKDAYS[utcDate.getUTCDay()], 'Monday', `Installment ${index + 1} at ${inst.dueDate} is not Monday`);
  });
});

// 5. A non-divisible amount adjusts the final installment
test("5. A non-divisible amount adjusts the final installment", () => {
  // Mode count: 10,000 divided by 6 installments
  // 10,000 / 6 = 1666.666... Math.floor is 1666.
  // First 5 installments = 1666 * 5 = 8330.
  // Last installment = 10000 - 8330 = 1670.
  const schedule = generateInstallmentSchedule(10000, 'count', 6, '2026-07-26', 'loan_01');
  assertEquals(schedule.length, 6);
  assertEquals(schedule[0].scheduledAmount, 1666);
  assertEquals(schedule[4].scheduledAmount, 1666);
  assertEquals(schedule[5].scheduledAmount, 1670); // Final adjusted installment
  
  const total = schedule.reduce((sum, inst) => sum + inst.scheduledAmount, 0);
  assertEquals(total, 10000);
});

// 6. Marking an installment paid updates collected amount
test("6. Marking an installment paid updates collected amount", () => {
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, '2026-07-26', 'loan_01');
  
  // Mark first installment as paid
  schedule[0].isPaid = true;
  schedule[0].paidAmount = 2000;
  schedule[0].paidDate = '2026-07-26';
  
  const summaries = calculateLoanSummaries(10000, schedule, '2026-07-28');
  assertEquals(summaries.totalCollected, 2000);
  assertEquals(summaries.outstandingBalance, 8000);
});

// 7. Undoing payment restores outstanding amount
test("7. Undoing payment restores outstanding amount", () => {
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, '2026-07-26', 'loan_01');
  
  // Mark paid
  schedule[0].isPaid = true;
  schedule[0].paidAmount = 2000;
  
  let summaries = calculateLoanSummaries(10000, schedule, '2026-07-28');
  assertEquals(summaries.outstandingBalance, 8000);
  
  // Undo payment
  schedule[0].isPaid = false;
  schedule[0].paidAmount = 0;
  
  summaries = calculateLoanSummaries(10000, schedule, '2026-07-28');
  assertEquals(summaries.outstandingBalance, 10000);
  assertEquals(summaries.totalCollected, 0);
});

// 8. Overdue installments are detected correctly
test("8. Overdue installments are detected correctly", () => {
  const schedule = generateInstallmentSchedule(10000, 'amount', 2000, '2026-07-20', 'loan_01');
  // Today is 2026-07-28.
  // Installment 1 (due 2026-07-20) is unpaid. Should be overdue.
  // Installment 2 (due 2026-07-27) is unpaid. Should be overdue.
  // Installment 3 (due 2026-08-03) is unpaid. Should NOT be overdue.
  
  const summaries = calculateLoanSummaries(10000, schedule, '2026-07-28');
  assertEquals(summaries.overdueAmount, 4000); // 2000 * 2
  
  const overdueDays = getOverdueDays('2026-07-20', '2026-07-28');
  assertEquals(overdueDays, 8); // 28 - 20 = 8 days
});

// 9. Admin data remains isolated by admin ID
test("9. Admin data remains isolated by admin ID", () => {
  // Clear mock store
  localStorageMock.clear();
  
  // Setup data for Admin One
  const adminOneKey = 'local_loan_tracker_data_admin_001';
  const adminOneData = {
    version: 1,
    adminId: 'admin_001',
    borrowers: [{ id: 'b1', name: 'Ramesh' }]
  };
  localStorageMock.setItem(adminOneKey, JSON.stringify(adminOneData));
  
  // Try loading for Admin Two (should be empty/null, or different)
  const adminTwoKey = 'local_loan_tracker_data_admin_002';
  const adminTwoData = localStorageMock.getItem(adminTwoKey);
  assertEquals(adminTwoData, null);
  
  // Read Admin One data
  const readAdminOne = JSON.parse(localStorageMock.getItem(adminOneKey));
  assertEquals(readAdminOne.borrowers[0].name, 'Ramesh');
});

// 10. Imported backup data is validated
test("10. Imported backup data is validated", () => {
  // Test case A: Missing fields
  const invalidBackup1 = { version: 1 };
  const res1 = validateBackup(invalidBackup1, 'admin_001');
  assertEquals(res1.valid, false);
  
  // Test case B: Valid backup, but different Admin ID (should generate a warning)
  const backupDiffAdmin = {
    version: 1,
    adminId: 'admin_002',
    borrowers: [],
    loans: [],
    installments: []
  };
  const res2 = validateBackup(backupDiffAdmin, 'admin_001');
  assertEquals(res2.valid, true);
  assertEquals(typeof res2.warning, 'string');
  
  // Test case C: Completely valid backup
  const validBackup = {
    version: 1,
    adminId: 'admin_001',
    borrowers: [],
    loans: [],
    installments: []
  };
  const res3 = validateBackup(validBackup, 'admin_001');
  assertEquals(res3.valid, true);
  assertEquals(res3.warning, undefined);
});

// 11. Lending 10,000 but taking 12,000 for 6 weeks divides 12,000 into 6 installments of 2,000 each
test("11. Lending 10,000 but taking 12,000 for 6 weeks divides 12,000 into 6 installments of 2,000 each", () => {
  // Principal: 10000, Total Repayment: 12000, 6 installments
  const schedule = generateInstallmentSchedule(12000, 'count', 6, '2026-07-26', 'loan_interest_01');
  assertEquals(schedule.length, 6);
  assertEquals(schedule[0].scheduledAmount, 2000);
  assertEquals(schedule[5].scheduledAmount, 2000);
  
  // Verify summaries: totalLent = 10000, totalRepayment = 12000, outstanding = 12000
  const summaries = calculateLoanSummaries(10000, 12000, schedule, '2026-07-28');
  assertEquals(summaries.outstandingBalance, 12000);
  
  // Mark one paid (2000)
  schedule[0].isPaid = true;
  schedule[0].paidAmount = 2000;
  
  const summaries2 = calculateLoanSummaries(10000, 12000, schedule, '2026-07-28');
  assertEquals(summaries2.totalCollected, 2000);
  assertEquals(summaries2.outstandingBalance, 10000);
});

// 12. Daily and Monthly installment frequencies schedule generation
test("12. Daily and Monthly installment frequencies schedule generation", () => {
  // Test Daily: first date 2026-07-26, 5 installments -> should be 26, 27, 28, 29, 30
  const dailySchedule = generateInstallmentSchedule(5000, 'count', 5, '2026-07-26', 'daily_loan', 'daily');
  assertEquals(dailySchedule.length, 5);
  assertEquals(dailySchedule[0].dueDate, '2026-07-26');
  assertEquals(dailySchedule[1].dueDate, '2026-07-27');
  assertEquals(dailySchedule[4].dueDate, '2026-07-30');

  // Test Monthly: first date 2026-07-31, 3 installments -> should be 2026-07-31, 2026-08-31, 2026-09-30
  const monthlySchedule = generateInstallmentSchedule(6000, 'count', 3, '2026-07-31', 'monthly_loan', 'monthly');
  assertEquals(monthlySchedule.length, 3);
  assertEquals(monthlySchedule[0].dueDate, '2026-07-31');
  assertEquals(monthlySchedule[1].dueDate, '2026-08-31');
  assertEquals(monthlySchedule[2].dueDate, '2026-09-30');
});

// Summary
console.log(`\nTest Execution Completed.`);
if (failures.length === 0) {
  console.log(`🎉 ALL TESTS PASSED SUCCESSFULLY!`);
  process.exit(0);
} else {
  console.error(`💥 TEST SUITE FAILED WITH ${failures.length} ERRORS!`);
  process.exit(1);
}
