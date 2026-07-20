// Service to manage localStorage operations with isolation, backups, and sample data

import { generateInstallmentSchedule, addDays } from '../utils/loanUtils';

const STORAGE_VERSION = 1;

export function getKeyForAdmin(adminId) {
  return `local_loan_tracker_data_${adminId}`;
}

export function getSnapshotKeyForAdmin(adminId) {
  return `local_loan_tracker_snapshot_${adminId}`;
}

export function getDefaultData(adminId) {
  return {
    version: STORAGE_VERSION,
    adminId: adminId,
    borrowers: [],
    loans: [],
    installments: [],
    settings: {
      currency: "INR",
      dateFormat: "DD-MM-YYYY",
      weekStartsOn: "Monday"
    },
    updatedAt: new Date().toISOString()
  };
}

/**
 * Loads admin data from localStorage
 */
export function loadDataForAdmin(adminId) {
  if (!adminId) return null;
  const key = getKeyForAdmin(adminId);
  const raw = localStorage.getItem(key);
  if (!raw) {
    const defaultData = getDefaultData(adminId);
    saveDataForAdmin(adminId, defaultData);
    return defaultData;
  }
  try {
    const parsed = JSON.parse(raw);
    // Future migrations would go here if version changes
    return parsed;
  } catch (e) {
    console.error("Failed to parse storage data", e);
    return getDefaultData(adminId);
  }
}

/**
 * Saves admin data to localStorage
 */
export function saveDataForAdmin(adminId, data) {
  if (!adminId || !data) return;
  const key = getKeyForAdmin(adminId);
  const dataToSave = {
    ...data,
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem(key, JSON.stringify(dataToSave));
}

/**
 * Resets admin data
 */
export function resetDataForAdmin(adminId) {
  if (!adminId) return;
  // Create an automatic snapshot before reset
  createBackupSnapshot(adminId);
  const defaultData = getDefaultData(adminId);
  saveDataForAdmin(adminId, defaultData);
  return defaultData;
}

/**
 * Creates a backup snapshot key before destructive actions
 */
export function createBackupSnapshot(adminId) {
  if (!adminId) return;
  const currentKey = getKeyForAdmin(adminId);
  const currentData = localStorage.getItem(currentKey);
  if (currentData) {
    const snapshotKey = getSnapshotKeyForAdmin(adminId);
    localStorage.setItem(snapshotKey, currentData);
  }
}

/**
 * Restores from snapshot if needed (helper)
 */
export function restoreFromSnapshot(adminId) {
  if (!adminId) return null;
  const snapshotKey = getSnapshotKeyForAdmin(adminId);
  const snapshotData = localStorage.getItem(snapshotKey);
  if (snapshotData) {
    const currentKey = getKeyForAdmin(adminId);
    localStorage.setItem(currentKey, snapshotData);
    return JSON.parse(snapshotData);
  }
  return null;
}

/**
 * Validates a backup payload structure
 */
export function validateBackup(data, currentAdminId) {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Backup content is not a valid JSON object.' };
  }
  if (!data.version) {
    return { valid: false, error: 'Invalid backup format: Version property is missing.' };
  }
  if (!data.adminId) {
    return { valid: false, error: 'Invalid backup format: Admin association is missing.' };
  }
  if (!Array.isArray(data.borrowers) || !Array.isArray(data.loans) || !Array.isArray(data.installments)) {
    return { valid: false, error: 'Invalid backup format: Essential lists (borrowers, loans, or installments) are missing.' };
  }
  
  if (data.adminId !== currentAdminId) {
    return {
      valid: true,
      warning: `This backup belongs to Admin "${data.adminId}". You are currently logged in as "${currentAdminId}". Restoring will merge/overwrite your current data with this administrator's data.`
    };
  }
  
  return { valid: true };
}

/**
 * Seeds sample data for testing flow
 */
export function seedSampleData(adminId) {
  // Let's set a fixed baseline relative to current local time or a hardcoded 2026-07-20 date
  // Since the acceptance flow expects "overdue" and "upcoming" relative to today,
  // we should use the actual current date as 'today' and project backwards and forwards!
  const today = new Date();
  const formatYMD = (d) => d.toISOString().split('T')[0];
  const todayStr = formatYMD(today);
  
  // Calculate Sunday of current week
  // Sunday is day 0
  const currentDay = today.getDay();
  
  // 1. Ramesh Kumar (Active 10,000 Loan, 2000 weekly, Sunday repayment)
  // Let's make the loan start 3 weeks ago
  const rameshLoanDate = new Date(today);
  rameshLoanDate.setDate(today.getDate() - 21); // 3 weeks ago
  const rameshLoanDateStr = formatYMD(rameshLoanDate);
  
  // Repayment starts next Sunday after rameshLoanDateStr
  // Find weekday index of rameshLoanDate
  const rStartDay = rameshLoanDate.getDay();
  let daysToSunday = (7 - rStartDay) % 7;
  if (daysToSunday === 0) daysToSunday = 7;
  
  const rFirstInstDate = new Date(rameshLoanDate);
  rFirstInstDate.setDate(rameshLoanDate.getDate() + daysToSunday);
  const rFirstInstDateStr = formatYMD(rFirstInstDate);

  const b1 = {
    id: `b_${adminId}_001`,
    name: "Ramesh Kumar",
    phone: "9876543210",
    altPhone: "9876543211",
    address: "123, Gandhi Road",
    area: "South Ward",
    idNote: "Aadhaar Card: XXXX-XXXX-1234",
    notes: "Regular vegetable vendor in local market.",
    createdDate: rameshLoanDateStr,
    archived: false
  };

  const l1 = {
    id: `l_${adminId}_001`,
    borrowerId: b1.id,
    adminId: adminId,
    principal: 10000,
    totalRepayment: 10000,
    loanGivenDate: rameshLoanDateStr,
    weeklyInstallment: 2000,
    numInstallments: 5,
    repaymentWeekday: "Sunday",
    firstInstallmentDate: rFirstInstDateStr,
    notes: "Festive season stock loan.",
    status: "active",
    createdDate: rameshLoanDateStr,
    updatedAt: rameshLoanDateStr
  };

  // Generate 5 installments starting from rFirstInstDateStr
  const insts1 = generateInstallmentSchedule(10000, 'amount', 2000, rFirstInstDateStr, l1.id);
  
  // Installments details:
  // Inst 0 (e.g. 21 - daysToSunday days ago): Paid
  // Inst 1 (e.g. 14 - daysToSunday days ago): Paid
  // Inst 2 (e.g. 7 - daysToSunday days ago): Unpaid (Overdue!)
  // Inst 3 (e.g. Next Sunday): Unpaid (Upcoming)
  // Inst 4 (e.g. Sunday after next): Unpaid (Upcoming)
  
  // Mark first two paid
  if (insts1.length >= 2) {
    insts1[0].isPaid = true;
    insts1[0].paidAmount = 2000;
    insts1[0].paidDate = insts1[0].dueDate;
    
    insts1[1].isPaid = true;
    insts1[1].paidAmount = 2000;
    insts1[1].paidDate = insts1[1].dueDate;
  }

  // 2. Suresh Raina (Completed loan)
  // Loan was given 2 months ago, completed 2 weeks ago
  const sureshLoanDate = new Date(today);
  sureshLoanDate.setDate(today.getDate() - 60);
  const sureshLoanDateStr = formatYMD(sureshLoanDate);

  const b2 = {
    id: `b_${adminId}_002`,
    name: "Suresh Raina",
    phone: "9812345678",
    altPhone: "",
    address: "Sector 4, Raj Nagar",
    area: "Raj Nagar",
    idNote: "Driving License: DL-XXXXXX",
    notes: "Grocery store owner. Very punctual.",
    createdDate: sureshLoanDateStr,
    archived: false
  };

  const l2 = {
    id: `l_${adminId}_002`,
    borrowerId: b2.id,
    adminId: adminId,
    principal: 5000,
    totalRepayment: 5000,
    loanGivenDate: sureshLoanDateStr,
    weeklyInstallment: 1000,
    numInstallments: 5,
    repaymentWeekday: "Monday",
    firstInstallmentDate: addDays(sureshLoanDateStr, 7), // next monday
    notes: "Store shelf repair.",
    status: "completed",
    createdDate: sureshLoanDateStr,
    updatedAt: todayStr
  };

  const insts2 = generateInstallmentSchedule(5000, 'amount', 1000, l2.firstInstallmentDate, l2.id);
  insts2.forEach(inst => {
    inst.isPaid = true;
    inst.paidAmount = 1000;
    inst.paidDate = inst.dueDate;
  });

  // 3. Anita Sharma (Active borrower, Paused loan)
  const anitaLoanDate = new Date(today);
  anitaLoanDate.setDate(today.getDate() - 30);
  const anitaLoanDateStr = formatYMD(anitaLoanDate);

  const b3 = {
    id: `b_${adminId}_003`,
    name: "Anita Sharma",
    phone: "9765432109",
    altPhone: "9765432100",
    address: "45-A, Cross Street",
    area: "West Market",
    idNote: "Voter Card: VK-998877",
    notes: "Tailoring shop owner.",
    createdDate: anitaLoanDateStr,
    archived: false
  };

  const l3 = {
    id: `l_${adminId}_003`,
    borrowerId: b3.id,
    adminId: adminId,
    principal: 6000,
    totalRepayment: 6000,
    loanGivenDate: anitaLoanDateStr,
    weeklyInstallment: 1000,
    numInstallments: 6,
    repaymentWeekday: "Wednesday",
    firstInstallmentDate: addDays(anitaLoanDateStr, 7),
    notes: "Sewing machine upgrades.",
    status: "paused",
    createdDate: anitaLoanDateStr,
    updatedAt: todayStr
  };

  const insts3 = generateInstallmentSchedule(6000, 'amount', 1000, l3.firstInstallmentDate, l3.id);
  // Mark 1 paid
  if (insts3.length >= 1) {
    insts3[0].isPaid = true;
    insts3[0].paidAmount = 1000;
    insts3[0].paidDate = insts3[0].dueDate;
  }

  const seededData = {
    version: STORAGE_VERSION,
    adminId: adminId,
    borrowers: [b1, b2, b3],
    loans: [l1, l2, l3],
    installments: [...insts1, ...insts2, ...insts3],
    settings: {
      currency: "INR",
      dateFormat: "DD-MM-YYYY",
      weekStartsOn: "Monday"
    },
    updatedAt: new Date().toISOString()
  };

  saveDataForAdmin(adminId, seededData);
  return seededData;
}
