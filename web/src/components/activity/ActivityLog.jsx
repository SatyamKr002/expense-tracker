import { Clock, HandCoins, Receipt } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';

export default function ActivityLog() {
  const { allExpenses, allSettlements, getUserById, getGroupById, currency, currentUserId } = useExpense();

  const nameOf = (userId) => (userId === currentUserId ? 'You' : getUserById(userId).name);

  const activities = [
    ...allExpenses.map((e) => ({ ...e, type: 'expense' })),
    ...allSettlements.map((s) => ({ ...s, type: 'settlement' })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <div className="activity-container">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <Clock size={20} color="var(--primary)" />
        <h2 style={{ fontSize: '16px', fontWeight: 700 }}>Activity across all groups</h2>
      </div>

      {activities.length === 0 ? (
        <div className="empty-state">
          <Clock size={40} />
          <h4>No recent activity</h4>
        </div>
      ) : (
        activities.map((act) => {
          const groupName = getGroupById(act.groupId)?.name || 'Group';
          const when = new Date(act.createdAt).toLocaleString();
          const isExpense = act.type === 'expense';

          return (
            <div
              key={act.id}
              className="group-card"
              style={{ gap: '12px', ...(isExpense ? {} : { borderColor: 'var(--success-border)' }) }}
            >
              <div
                className="group-icon"
                style={{
                  width: '40px',
                  height: '40px',
                  backgroundColor: isExpense ? 'var(--primary-light)' : 'var(--success-light)',
                  color: isExpense ? 'var(--primary)' : 'var(--success)',
                }}
              >
                {isExpense ? <Receipt size={20} /> : <HandCoins size={20} />}
              </div>
              <div className="group-info">
                <div className="group-name" style={{ fontSize: '13px' }}>
                  {isExpense ? (
                    <>
                      <strong>{nameOf(act.paidByUserId)}</strong> added "{act.description}"
                    </>
                  ) : (
                    <>
                      <strong>{nameOf(act.paidByUserId)}</strong> paid <strong>{nameOf(act.paidToUserId)}</strong>
                    </>
                  )}
                </div>
                <div className="group-meta">
                  In {groupName} • {when}
                </div>
              </div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: isExpense ? 'var(--text-primary)' : 'var(--success)' }}>
                {formatMoney(currency, act.amount)}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
