import { Plus, Users } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';

export default function GroupList() {
  const { groups, loading, currency, currentUserId, getGroupBalances, setSelectedGroupId, openModal } =
    useExpense();

  const myBalances = groups.map((g) => getGroupBalances(g.id)[currentUserId] || 0);
  const owedToMe = myBalances.filter((b) => b > 0).reduce((s, b) => s + b, 0);
  const iOwe = myBalances.filter((b) => b < 0).reduce((s, b) => s - b, 0);

  return (
    <div className="group-list-container">
      <div className="balance-summary-card">
        <div className="summary-label">Overall</div>
        <div className="summary-amount" style={{ fontSize: '24px' }}>
          {groups.length} {groups.length === 1 ? 'Group' : 'Groups'}
        </div>
        <div className="summary-grid">
          <div className="summary-grid-item">
            <span>You are owed</span>
            <strong>{formatMoney(currency, owedToMe)}</strong>
          </div>
          <div className="summary-grid-item">
            <span>You owe</span>
            <strong>{formatMoney(currency, iOwe)}</strong>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700 }}>Your Groups</h2>
        <button
          className="btn btn-secondary"
          style={{ padding: '6px 12px', fontSize: '13px' }}
          onClick={() => openModal('createGroup')}
        >
          <Plus size={16} /> New Group
        </button>
      </div>

      {loading && groups.length === 0 ? (
        <div className="empty-state">Loading your groups…</div>
      ) : groups.length === 0 ? (
        <div className="empty-state">
          <Users size={48} />
          <h3>No groups yet</h3>
          <p style={{ fontSize: '13px', marginTop: '6px', marginBottom: '16px' }}>
            Create your first group to start recording shared expenses!
          </p>
          <button className="btn btn-primary" onClick={() => openModal('createGroup')}>
            <Plus size={16} /> Create New Group
          </button>
        </div>
      ) : (
        groups.map((group, index) => {
          const balance = myBalances[index];
          return (
            <div key={group.id} className="group-card" onClick={() => setSelectedGroupId(group.id)}>
              <div className="group-icon" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                👥
              </div>
              <div className="group-info">
                <div className="group-name">{group.name}</div>
                <div className="group-meta">
                  {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'} • Created{' '}
                  {new Date(group.createdAt).toLocaleDateString()}
                </div>
              </div>
              <div className="group-balance">
                {balance > 0 ? (
                  <div className="amount-stack">
                    <span className="amount">+{formatMoney(currency, balance)}</span>
                    <span className="amount-label">you're owed</span>
                  </div>
                ) : balance < 0 ? (
                  <div className="amount-stack owe">
                    <span className="amount">−{formatMoney(currency, balance)}</span>
                    <span className="amount-label">you owe</span>
                  </div>
                ) : (
                  <span className="balance-tag neutral">settled</span>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
