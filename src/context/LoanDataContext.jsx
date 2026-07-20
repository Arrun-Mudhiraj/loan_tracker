import React, { createContext, useState, useEffect, useContext } from 'react';
import { useAuth } from './AuthContext';
import * as storageService from '../services/storageService';
import { calculateLoanSummaries } from '../utils/loanUtils';

const LoanDataContext = createContext(null);

export const LoanDataProvider = ({ children }) => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load data when active user changes
  useEffect(() => {
    if (user?.id) {
      setLoading(true);
      const loaded = storageService.loadDataForAdmin(user.id);
      setData(loaded);
      setLoading(false);
    } else {
      setData(null);
      setLoading(false);
    }
  }, [user?.id]);

  const updateStateAndSave = (newData) => {
    setData(newData);
    storageService.saveDataForAdmin(user.id, newData);
  };

  // Borrower Operations
  const addBorrower = (borrower) => {
    if (!data) return;
    const newBorrower = {
      ...borrower,
      id: `b_${user.id}_${Date.now()}`,
      createdDate: new Date().toISOString().split('T')[0],
      archived: false
    };
    const updated = {
      ...data,
      borrowers: [...data.borrowers, newBorrower]
    };
    updateStateAndSave(updated);
    return newBorrower;
  };

  const updateBorrower = (updatedBorrower) => {
    if (!data) return;
    const updatedBorrowers = data.borrowers.map(b => 
      b.id === updatedBorrower.id ? { ...b, ...updatedBorrower } : b
    );
    updateStateAndSave({
      ...data,
      borrowers: updatedBorrowers
    });
  };

  const deleteBorrower = (borrowerId) => {
    if (!data) return;
    // Delete borrower, their loans, and their installments
    const loansToDelete = data.loans.filter(l => l.borrowerId === borrowerId);
    const loanIds = loansToDelete.map(l => l.id);
    
    const updatedBorrowers = data.borrowers.filter(b => b.id !== borrowerId);
    const updatedLoans = data.loans.filter(l => l.borrowerId !== borrowerId);
    const updatedInstallments = data.installments.filter(inst => !loanIds.includes(inst.loanId));
    
    updateStateAndSave({
      ...data,
      borrowers: updatedBorrowers,
      loans: updatedLoans,
      installments: updatedInstallments
    });
  };

  const archiveBorrower = (borrowerId) => {
    if (!data) return;
    const updatedBorrowers = data.borrowers.map(b => 
      b.id === borrowerId ? { ...b, archived: true } : b
    );
    updateStateAndSave({
      ...data,
      borrowers: updatedBorrowers
    });
  };

  const restoreBorrower = (borrowerId) => {
    if (!data) return;
    const updatedBorrowers = data.borrowers.map(b => 
      b.id === borrowerId ? { ...b, archived: false } : b
    );
    updateStateAndSave({
      ...data,
      borrowers: updatedBorrowers
    });
  };

  // Loan Operations
  const addLoan = (loan, installments) => {
    if (!data) return;
    const newLoan = {
      ...loan,
      id: `l_${user.id}_${Date.now()}`,
      adminId: user.id,
      status: 'active',
      createdDate: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0]
    };
    
    // Assign correct loan ID to installments
    const assignedInstallments = installments.map((inst, idx) => ({
      ...inst,
      id: `inst_${newLoan.id}_${idx + 1}`,
      loanId: newLoan.id
    }));

    updateStateAndSave({
      ...data,
      loans: [...data.loans, newLoan],
      installments: [...data.installments, ...assignedInstallments]
    });
    
    return newLoan;
  };

  const updateLoanStatus = (loanId, status) => {
    if (!data) return;
    const updatedLoans = data.loans.map(l => 
      l.id === loanId ? { ...l, status, updatedAt: new Date().toISOString().split('T')[0] } : l
    );
    updateStateAndSave({
      ...data,
      loans: updatedLoans
    });
  };

  // Installment Repayment Checkbox
  const toggleInstallmentPaid = (installmentId, loanId, isPaid, paidAmount, paidDate, notes = "") => {
    if (!data) return;

    // 1. Update installment details
    const updatedInstallments = data.installments.map(inst => {
      if (inst.id === installmentId) {
        return {
          ...inst,
          isPaid,
          paidAmount: isPaid ? Number(paidAmount) : 0,
          paidDate: isPaid ? (paidDate || new Date().toISOString().split('T')[0]) : null,
          notes: notes || ""
        };
      }
      return inst;
    });

    // 2. Compute loan status after this update
    const loanInstallments = updatedInstallments.filter(inst => inst.loanId === loanId);
    const loan = data.loans.find(l => l.id === loanId);
    
    let newStatus = loan?.status || 'active';
    
    if (newStatus !== 'cancelled') {
      const allPaid = loanInstallments.length > 0 && loanInstallments.every(inst => inst.isPaid);
      if (allPaid) {
        newStatus = 'completed';
      } else if (newStatus === 'completed') {
        newStatus = 'active'; // Revert back to active if unchecked
      }
    }

    const updatedLoans = data.loans.map(l => 
      l.id === loanId ? { ...l, status: newStatus, updatedAt: new Date().toISOString().split('T')[0] } : l
    );

    updateStateAndSave({
      ...data,
      loans: updatedLoans,
      installments: updatedInstallments
    });
  };

  const editInstallmentPayment = (installmentId, paidAmount, paidDate, notes) => {
    if (!data) return;
    const updatedInstallments = data.installments.map(inst => {
      if (inst.id === installmentId) {
        return {
          ...inst,
          paidAmount: Number(paidAmount),
          paidDate: paidDate,
          notes: notes || ""
        };
      }
      return inst;
    });
    updateStateAndSave({
      ...data,
      installments: updatedInstallments
    });
  };

  // Backup & Import/Reset operations
  const exportBackup = () => {
    if (!data) return null;
    return {
      ...data,
      exportDate: new Date().toISOString()
    };
  };

  const importBackup = (backupData) => {
    if (!user?.id) return { success: false, error: 'No authenticated user' };
    
    const validation = storageService.validateBackup(backupData, user.id);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    // Save auto backup snapshot before replacing
    storageService.createBackupSnapshot(user.id);
    
    // Re-structure backupData to match this admin's schema if merging
    const restoredData = {
      version: STORAGE_VERSION,
      adminId: user.id, // Ensure it gets mapped to current logged in admin
      borrowers: backupData.borrowers,
      loans: backupData.loans,
      installments: backupData.installments,
      settings: backupData.settings || data.settings,
      updatedAt: new Date().toISOString()
    };

    updateStateAndSave(restoredData);
    return { success: true, warning: validation.warning };
  };

  const resetAllData = () => {
    if (!user?.id) return;
    const defaultData = storageService.resetDataForAdmin(user.id);
    setData(defaultData);
  };

  const loadSampleData = () => {
    if (!user?.id) return;
    storageService.createBackupSnapshot(user.id);
    const seeded = storageService.seedSampleData(user.id);
    setData(seeded);
  };

  const updateSettings = (newSettings) => {
    if (!data) return;
    updateStateAndSave({
      ...data,
      settings: {
        ...data.settings,
        ...newSettings
      }
    });
  };

  return (
    <LoanDataContext.Provider value={{
      loading: loading || data === null,
      borrowers: data?.borrowers || [],
      loans: data?.loans || [],
      installments: data?.installments || [],
      settings: data?.settings || {},
      addBorrower,
      updateBorrower,
      deleteBorrower,
      archiveBorrower,
      restoreBorrower,
      addLoan,
      updateLoanStatus,
      toggleInstallmentPaid,
      editInstallmentPayment,
      exportBackup,
      importBackup,
      resetAllData,
      loadSampleData,
      updateSettings
    }}>
      {children}
    </LoanDataContext.Provider>
  );
};

export const useLoanData = () => {
  const context = useContext(LoanDataContext);
  if (!context) {
    throw new Error('useLoanData must be used within a LoanDataProvider');
  }
  return context;
};
