import { Plus, Users } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';
import { tileClass } from '../../utils/tiles';

export default function GroupList() {
  const { groups, loading, currency, currentUserId, getGroupBalances, setSelectedGroupId, openModal } =
    useExpense();

  const myBalances = groups.map((g) => getGroupBalances(g.id)[currentUserId] || 0);
  const owedToMe = myBalances.filter((b) => b > 0).reduce((s, b) => s + b, 0);
  const iOwe = myBalances.filter((b) => b < 0).reduce((s, b) => s - b, 0);
  const net = owedToMe - iOwe;

  const netLabel = net > 0.004 ? "Overall, you're owed" : net < -0.004 ? 'Overall, you owe' : "You're all settled up";

  return (
    <div className="group-list-container">
      <div className="balance-summary-card">
        <div className="summary-label">{netLabel}</div>
        <div className={`summary-amount ${net < -0.004 ? 'owe' : ''}`}>{formatMoney(currency, net)}</div>
        <div className="summary-grid">
          <div className="summary-grid-item">
            <span>Owed to you</span>
            <strong>{formatMoney(currency, owedToMe)}</strong>
          </div>
          <div className="summary-grid-item">
            <span>You owe</span>
            <strong className={iOwe > 0 ? 'owe' : ''}>{formatMoney(currency, iOwe)}</strong>
          </div>
        </div>
      </div>

      <div className="section-head">
        <h2>
          {groups.length} {groups.length === 1 ? 'group' : 'groups'}
        </h2>
        <button className="btn btn-secondary sm" onClick={() => openModal('createGroup')}>
          <Plus size={16} /> New group
        </button>
      </div>

      {loading && groups.length === 0 ? (
        <div className="empty-state">Loading your groups…</div>
      ) : groups.length === 0 ? (
        <div className="empty-state">
          <Users size={48} />
          <h3>No groups yet</h3>
          <p style={{ fontSize: '14px', margin: '6px 0 18px' }}>
            Make a group for a trip, a flat or a dinner, then add friends by email.
          </p>
          <button className="btn btn-primary" onClick={() => openModal('createGroup')}>
            <Plus size={16} /> Create a group
          </button>
        </div>
      ) : (
        groups.map((group, index) => {
          const balance = myBalances[index];
          return (
            <button
              key={group.id}
              type="button"
              className="group-card clickable"
              style={{ width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit' }}
              onClick={() => setSelectedGroupId(group.id)}
            >
              <div className={`group-icon ${tileClass(group.id)}`}>
                <Users size={20} />
              </div>
              <div className="group-info">
                <div className="group-name" style={{ fontSize: '16px', fontWeight: 800 }}>
                  {group.name}
                </div>
                <div className="group-meta">
                  {group.memberCount} {group.memberCount === 1 ? 'person' : 'people'} · since{' '}
                  {new Date(group.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </div>
              </div>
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
                <span className="balance-tag">settled</span>
              )}
            </button>
          );
        })
      )}
    </div>
  );
}
