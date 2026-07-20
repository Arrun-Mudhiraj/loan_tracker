import React, { useState, useEffect } from 'react';
import { useLoanData } from '../context/LoanDataContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ShieldCheck, Info, HelpCircle, HardDrive, KeyRound, UserPlus, Trash2 } from 'lucide-react';

export default function Settings() {
  const { user } = useAuth();
  const { settings, updateSettings } = useLoanData();
  const { addToast } = useToast();

  // For Admin creation (mohan only)
  const isMohan = user?.username === 'mohan';
  const [localAdmins, setLocalAdmins] = useState([]);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isMohan) {
      const stored = localStorage.getItem('local_loan_tracker_created_admins');
      if (stored) {
        setLocalAdmins(JSON.parse(stored));
      }
    }
  }, [isMohan]);

  const handleSettingChange = (key, value) => {
    updateSettings({ [key]: value });
    addToast("Settings updated.", "success");
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    if (!newUsername.trim() || !newDisplayName.trim() || !newPassword.trim()) {
      addToast("All fields are required.", "error");
      return;
    }
    
    // Check if username is already taken
    const usernameLower = newUsername.trim().toLowerCase();
    if (usernameLower === 'mohan' || usernameLower === 'admin1' || usernameLower === 'admin2') {
      addToast("Username is already taken by predefined configuration.", "error");
      return;
    }
    
    if (localAdmins.some(adm => adm.username.toLowerCase() === usernameLower)) {
      addToast("Username is already taken by a created account.", "error");
      return;
    }

    setCreating(true);
    try {
      const { token } = JSON.parse(localStorage.getItem('local_loan_tracker_auth') || '{}');
      const res = await fetch('/api/hash-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ password: newPassword })
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate password hash");
      }
      
      const newAdminObj = {
        id: `admin_local_${Date.now()}`,
        username: newUsername.trim(),
        displayName: newDisplayName.trim(),
        passwordHash: data.hash,
        role: 'admin',
        active: true
      };
      
      const updatedList = [...localAdmins, newAdminObj];
      localStorage.setItem('local_loan_tracker_created_admins', JSON.stringify(updatedList));
      setLocalAdmins(updatedList);
      
      setNewUsername('');
      setNewDisplayName('');
      setNewPassword('');
      addToast(`Administrator "${newDisplayName.trim()}" registered successfully!`, "success");
    } catch (err) {
      addToast(err.message, "error");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteAdmin = (adminId, adminName) => {
    if (confirm(`Are you sure you want to delete admin account "${adminName}"?`)) {
      const updatedList = localAdmins.filter(adm => adm.id !== adminId);
      localStorage.setItem('local_loan_tracker_created_admins', JSON.stringify(updatedList));
      setLocalAdmins(updatedList);
      addToast(`Admin account "${adminName}" deleted.`, "info");
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Configure application settings and review local storage limits.</p>
        </div>
      </div>

      {/* Storage Limit Notice */}
      <div className="detail-section" style={{ backgroundColor: 'rgba(245, 158, 11, 0.05)', borderColor: 'var(--color-warning-border)' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.5rem', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HardDrive size={20} />
          <span>Important Browser Storage Notice</span>
        </h3>
        <ul style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <li><strong>Local Storage Only</strong>: All borrower, loan, installment, and payment logs are saved strictly in this browser’s `localStorage`.</li>
          <li><strong>No Sync</strong>: Data will <strong>not</strong> automatically synchronize between computers, tablets, or mobile phones.</li>
          <li><strong>Data Loss Risk</strong>: Clearing your browser history/storage will permanently delete your records.</li>
          <li><strong>Admin Isolation</strong>: Logs are isolated under your admin namespace: <code>local_loan_tracker_data_{user?.id || 'admin_id'}</code>.</li>
        </ul>
      </div>

      {/* Config Form */}
      <div className="detail-section">
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1.25rem' }}>App Configuration</h3>
        
        <div className="form-group">
          <label className="form-label" htmlFor="currency">Currency Code</label>
          <select 
            id="currency" 
            className="form-control" 
            value={settings.currency || 'INR'}
            disabled
          >
            <option value="INR">Indian Rupee (INR - ₹)</option>
          </select>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Currently locked to Indian Rupee (INR) formatting.
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="dateFormat">Display Date Format</label>
          <select 
            id="dateFormat" 
            className="form-control" 
            value={settings.dateFormat || 'DD-MM-YYYY'}
            disabled
          >
            <option value="DD-MM-YYYY">DD-MM-YYYY (e.g. 20-07-2026)</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="weekStartsOn">Week Starts On</label>
          <select 
            id="weekStartsOn" 
            className="form-control" 
            value={settings.weekStartsOn || 'Monday'}
            onChange={(e) => handleSettingChange('weekStartsOn', e.target.value)}
          >
            <option value="Monday">Monday</option>
            <option value="Sunday">Sunday</option>
          </select>
        </div>
      </div>

      {/* Dynamic Admin Account Creator (Exclusively for mohan) */}
      {isMohan && (
        <div className="detail-section">
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <UserPlus size={20} color="var(--color-primary)" />
            <span>Admin Account Creator</span>
          </h3>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            As the primary administrator (<strong>mohan</strong>), you can create and manage extra admin accounts stored locally.
          </p>

          <form onSubmit={handleCreateAdmin} style={{ marginBottom: '2rem', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', backgroundColor: 'rgba(255, 255, 255, 0.01)' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1rem' }}>Create New Admin Account</h4>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="newUsername">Username *</label>
                <input
                  type="text"
                  id="newUsername"
                  className="form-control"
                  placeholder="e.g. suresh_admin"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="newDisplayName">Display Name *</label>
                <input
                  type="text"
                  id="newDisplayName"
                  className="form-control"
                  placeholder="e.g. Suresh Kumar"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="newPassword">Password *</label>
              <input
                type="password"
                id="newPassword"
                className="form-control"
                placeholder="e.g. SecretPassword123"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={creating}>
              {creating ? "Hashing & Registering..." : "Register Admin Account"}
            </button>
          </form>

          <div>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.75rem' }}>Registered Local Admins ({localAdmins.length})</h4>
            {localAdmins.length === 0 ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>No additional local admin accounts registered yet.</p>
            ) : (
              <div className="table-container" style={{ border: 'none', boxShadow: 'none', margin: 0 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Username</th>
                      <th>Display Name</th>
                      <th>Role</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {localAdmins.map(adm => (
                      <tr key={adm.id}>
                        <td style={{ fontWeight: 600 }}>{adm.username}</td>
                        <td>{adm.displayName}</td>
                        <td><span style={{ fontSize: '0.75rem', padding: '0.1rem 0.4rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', textTransform: 'uppercase' }}>{adm.role}</span></td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-danger btn-icon"
                            title="Delete Admin"
                            onClick={() => handleDeleteAdmin(adm.id, adm.displayName)}
                            style={{ padding: '0.25rem' }}
                          >
                            <Trash2 size={14} />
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
      )}

      {/* Admin Modification info */}
      <div className="detail-section">
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <KeyRound size={20} color="var(--color-primary)" />
          <span>Security & User Management</span>
        </h3>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
          To add, modify, or remove administrator credentials, you must update the read-only users configuration:
        </p>
        <div style={{ padding: '0.75rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--text-primary)', marginBottom: '1rem' }}>
          users_data/users.json
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          After modifying the JSON file with valid password hashes generated using Werkzeug, commit and redeploy your application to Vercel to apply changes.
        </p>
      </div>
    </div>
  );
}
