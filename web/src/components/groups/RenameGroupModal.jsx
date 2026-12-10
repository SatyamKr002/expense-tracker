import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import ErrorBanner from '../common/ErrorBanner';

const MAX = 150;

export default function RenameGroupModal() {
  const { modalData, closeModal, getGroupById, renameGroup } = useExpense();
  const group = getGroupById(modalData.groupId);

  const [name, setName] = useState(group?.name ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = name.trim();
    if (!trimmed) return setError('Please enter a group name.');
    if (trimmed === group?.name) return closeModal();

    setBusy(true);
    try {
      await renameGroup(modalData.groupId, trimmed);
      closeModal();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="bottom-sheet" role="dialog" aria-label="Rename group">
        <div className="sheet-header">
          <div className="sheet-title">Rename group</div>
          <button className="icon-btn" onClick={closeModal} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="group-name">
              Group name
            </label>
            <input
              id="group-name"
              type="text"
              className="form-input"
              value={name}
              maxLength={MAX}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              required
            />
            <div className="field-hint">
              <span>Everyone in the group sees the new name.</span>
              <span>
                {name.length} / {MAX}
              </span>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ height: '52px' }} disabled={busy}>
            <Check size={18} /> {busy ? 'Saving…' : 'Save name'}
          </button>
        </form>
      </div>
    </div>
  );
}
