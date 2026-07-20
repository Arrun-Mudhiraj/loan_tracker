import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useLoanData } from '../context/LoanDataContext';
import { useToast } from '../context/ToastContext';
import { Save, ArrowLeft, User } from 'lucide-react';

export default function AddBorrower() {
  const { id } = useParams(); // If present, we are in Edit Mode
  const isEditMode = !!id;
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { borrowers, addBorrower, updateBorrower } = useLoanData();

  // Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('');
  const [idNote, setIdNote] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});

  // Load borrower data if in edit mode
  useEffect(() => {
    if (isEditMode) {
      const borrower = borrowers.find(b => b.id === id);
      if (borrower) {
        setName(borrower.name);
        setPhone(borrower.phone);
        setAltPhone(borrower.altPhone || '');
        setAddress(borrower.address || '');
        setArea(borrower.area || '');
        setIdNote(borrower.idNote || '');
        setNotes(borrower.notes || '');
      } else {
        addToast("Borrower not found", "error");
        navigate('/borrowers');
      }
    }
  }, [isEditMode, id, borrowers, navigate]);

  const validate = () => {
    const errs = {};
    if (!name.trim()) errs.name = "Full name is required";
    if (!phone.trim()) {
      errs.phone = "Phone number is required";
    } else if (!/^\d{10}$/.test(phone.trim())) {
      errs.phone = "Phone number must be exactly 10 digits";
    }
    if (altPhone.trim() && !/^\d{10}$/.test(altPhone.trim())) {
      errs.altPhone = "Alternative phone must be exactly 10 digits";
    }
    if (!address.trim()) errs.address = "Address is required";
    if (!area.trim()) errs.area = "Area or village is required";

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      altPhone: altPhone.trim(),
      address: address.trim(),
      area: area.trim(),
      idNote: idNote.trim(),
      notes: notes.trim(),
    };

    if (isEditMode) {
      updateBorrower({
        id,
        ...payload
      });
      addToast(`Borrower "${payload.name}" updated successfully.`, 'success');
    } else {
      const created = addBorrower(payload);
      addToast(`Borrower "${payload.name}" added successfully.`, 'success');
    }
    
    navigate(isEditMode ? `/borrower/${id}` : '/borrowers');
  };

  return (
    <div style={{ maxWidth: '700px', margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link to="/borrowers" className="btn btn-secondary btn-icon" style={{ padding: '0.4rem' }}>
              <ArrowLeft size={16} />
            </Link>
            <h1 className="page-title">{isEditMode ? 'Edit Borrower' : 'Add Borrower'}</h1>
          </div>
          <p className="page-subtitle" style={{ marginLeft: '2.5rem' }}>
            {isEditMode ? 'Modify profile info and notes.' : 'Register a new borrower in the tracker.'}
          </p>
        </div>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="name">Full Name *</label>
            <input
              type="text"
              id="name"
              className="form-control"
              placeholder="e.g. Ramesh Kumar"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {errors.name && <div className="error-message">{errors.name}</div>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="phone">Phone Number *</label>
              <input
                type="tel"
                id="phone"
                className="form-control"
                placeholder="10-digit number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              {errors.phone && <div className="error-message">{errors.phone}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="altPhone">Alternative Phone Number</label>
              <input
                type="tel"
                id="altPhone"
                className="form-control"
                placeholder="Optional 10-digit number"
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
              />
              {errors.altPhone && <div className="error-message">{errors.altPhone}</div>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="area">Area or Village *</label>
              <input
                type="text"
                id="area"
                className="form-control"
                placeholder="e.g. South Ward / Gandhi Nagar"
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
              {errors.area && <div className="error-message">{errors.area}</div>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="idNote">Identification Note</label>
              <input
                type="text"
                id="idNote"
                className="form-control"
                placeholder="e.g. Aadhaar: XXXX-XXXX-1234 / Voter ID"
                value={idNote}
                onChange={(e) => setIdNote(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="address">Full Address *</label>
            <textarea
              id="address"
              className="form-control"
              placeholder="Enter full physical address..."
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            {errors.address && <div className="error-message">{errors.address}</div>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="notes">General Notes</label>
            <textarea
              id="notes"
              className="form-control"
              placeholder="Any additional notes about the borrower..."
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '2rem' }}>
            <Link to={isEditMode ? `/borrower/${id}` : '/borrowers'} className="btn btn-secondary">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary">
              <Save size={18} />
              <span>{isEditMode ? 'Save Changes' : 'Register Borrower'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
