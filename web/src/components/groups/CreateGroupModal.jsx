import { useState } from 'react';
import { X, Plus, UserPlus, Trash2 } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import ErrorBanner from '../common/ErrorBanner';

export default function CreateGroupModal() {
  const { currentUser, findUserByEmail, createGroup, closeModal, setSelectedGroupId } = useExpense();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [members, setMembers] = useState([]); // [{ id, name, email }]
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAddMember = async () => {
    setError('');
    const value = email.trim().toLowerCase();
    if (!value) return;

    if (value === currentUser.email.toLowerCase()) {
      setError('You are added to the group automatically.');
      return;
    }
    if (members.some((m) => m.email === value)) {
      setError('That person is already in the list.');
      return;
    }

    setBusy(true);
    try {
      const user = await findUserByEmail(value);
      setMembers((prev) => [...prev, user]);
      setEmail('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setError('');
    setBusy(true);
    try {
      const { group, failures } = await createGroup(name, members);
      if (failures.length) {
        setError(`Group created, but some members could not be added: ${failures.join('; ')}`);
        return;
      }
      closeModal();
      setSelectedGroupId(group.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="bottom-sheet">
        <div className="sheet-header">
          <div className="sheet-title">New group</div>
          <button className="icon-btn" onClick={closeModal} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Group name</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Summer Goa Trip, Roommates"
              value={name}
              maxLength={150}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Add members by email</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="email"
                className="form-input"
                placeholder="friend@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMember();
                  }
                }}
              />
              <button type="button" className="btn btn-secondary" onClick={handleAddMember} disabled={busy}>
                <UserPlus size={16} />
              </button>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              They need to have registered an account first. You can also add members later.
            </div>
          </div>

          {members.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {members.map((m) => (
                <div key={m.id} className="group-card" style={{ padding: '10px 14px', marginBottom: 0 }}>
                  <div className="avatar sm">{m.name.charAt(0).toUpperCase()}</div>
                  <div className="group-info">
                    <div className="group-name" style={{ fontSize: '13px' }}>{m.name}</div>
                    <div className="group-meta">{m.email}</div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setMembers((prev) => prev.filter((x) => x.id !== m.id))}
                    title="Remove"
                  >
                    <Trash2 size={14} color="var(--text-secondary)" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: '20px' }} disabled={busy}>
            <Plus size={18} /> {busy ? 'Saving…' : 'Create group'}
          </button>
        </form>
      </div>
    </div>
  );
}
