import { useState } from 'react';
import { Plus, HandCoins, Receipt, Trash2, UserCheck, UserPlus, LogOut, Crown } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';
import ErrorBanner from '../common/ErrorBanner';

const TABS = [
  ['expenses', 'Expenses'],
  ['balances', 'Balances'],
  ['debts', 'Settle plan'],
  ['members', 'Members'],
];

export default function GroupDetail() {
  const {
    selectedGroupId,
    getGroupById,
    getUserById,
    getGroupExpenses,
    getGroupSettlements,
    getGroupBalances,
    getGroupDebts,
    currency,
    currentUserId,
    openModal,
    deleteExpense,
    addMemberByEmail,
    removeMember,
  } = useExpense();

  const [activeSubTab, setActiveSubTab] = useState('expenses');
  const [error, setError] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const group = getGroupById(selectedGroupId);
  if (!group) return <div className="empty-state">Loading group…</div>;

  const isCreator = group.createdByUserId === currentUserId;
  const expenses = getGroupExpenses(group.id);
  const settlements = getGroupSettlements(group.id);
  const balances = getGroupBalances(group.id);
  const debts = getGroupDebts(group.id);
  const myBalance = balances[currentUserId] || 0;
  const totalGroupSpend = expenses.reduce((sum, e) => sum + e.amount, 0);

  const run = async (action) => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteExpense = (expense) => {
    if (!window.confirm(`Delete "${expense.description}"? Balances will be recalculated.`)) return;
    run(() => deleteExpense(group.id, expense.id));
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!newMemberEmail.trim()) return;
    run(async () => {
      await addMemberByEmail(group.id, newMemberEmail);
      setNewMemberEmail('');
    });
  };

  const handleRemoveMember = (member) => {
    const leaving = member.userId === currentUserId;
    const question = leaving
      ? `Leave "${group.name}"?`
      : `Remove ${member.name} from "${group.name}"?`;
    if (!window.confirm(question)) return;
    run(() => removeMember(group.id, member.userId));
  };

  return (
    <div className="group-detail-container">
      <div className="balance-summary-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: 700 }}>{group.name}</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {group.members.length} {group.members.length === 1 ? 'member' : 'members'} • {settlements.length}{' '}
              {settlements.length === 1 ? 'settlement' : 'settlements'}
            </div>
          </div>
        </div>

        <div className="summary-grid" style={{ marginTop: '16px' }}>
          <div className="summary-grid-item">
            <span>Total group spend</span>
            <strong>{formatMoney(currency, totalGroupSpend)}</strong>
          </div>
          <div className="summary-grid-item">
            <span>Your net balance</span>
            <strong style={{ color: myBalance < 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
              {myBalance > 0 ? '+' : myBalance < 0 ? '−' : ''}
              {formatMoney(currency, myBalance)}
            </strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => openModal('addExpense', { groupId: group.id })}
          >
            <Plus size={16} /> Add Expense
          </button>
          <button
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={() => openModal('settleUp', { groupId: group.id })}
            disabled={debts.length === 0}
            title={debts.length === 0 ? 'Everyone is settled up' : undefined}
          >
            <HandCoins size={16} /> Settle Up
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', overflowX: 'auto' }}>
        {TABS.map(([key, label]) => (
          <button
            key={key}
            className={`category-pill ${activeSubTab === key ? 'active' : ''}`}
            onClick={() => setActiveSubTab(key)}
          >
            {key === 'expenses' ? `${label} (${expenses.length})` : label}
          </button>
        ))}
      </div>

      {activeSubTab === 'expenses' && (
        <div className="expenses-feed">
          {expenses.length === 0 ? (
            <div className="empty-state">
              <Receipt size={40} />
              <h4>No expenses recorded yet</h4>
              <p style={{ fontSize: '12px', marginTop: '4px' }}>
                Tap "Add Expense" above to log meals, trips, or bills.
              </p>
            </div>
          ) : (
            expenses.map((exp) => {
              const payer = getUserById(exp.paidByUserId);
              const mySplit = exp.splits.find((s) => s.userId === currentUserId);
              const isPayer = exp.paidByUserId === currentUserId;
              const canDelete = isPayer || isCreator;

              return (
                <div key={exp.id} className="group-card" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div className="group-icon" style={{ width: '42px', height: '42px', fontSize: '18px' }}>
                      🧾
                    </div>
                    <div>
                      <div className="group-name" style={{ fontSize: '14px' }}>{exp.description}</div>
                      <div className="group-meta">
                        {isPayer ? 'You' : payer.name} paid {formatMoney(currency, exp.amount)} •{' '}
                        {exp.splitType} • {new Date(exp.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {isPayer ? (
                      <div className="amount-stack">
                        <span className="amount">+{formatMoney(currency, exp.amount - (mySplit?.amount || 0))}</span>
                        <span className="amount-label">you lent</span>
                      </div>
                    ) : mySplit ? (
                      <div className="amount-stack owe">
                        <span className="amount">−{formatMoney(currency, mySplit.amount)}</span>
                        <span className="amount-label">you owe</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>not involved</div>
                    )}
                    {canDelete && (
                      <button
                        className="icon-btn"
                        style={{ width: '28px', height: '28px' }}
                        onClick={() => handleDeleteExpense(exp)}
                        disabled={busy}
                        title="Delete expense"
                      >
                        <Trash2 size={14} color="var(--text-secondary)" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeSubTab === 'balances' && (
        <div className="balances-list">
          {group.members.map((member) => {
            const bal = balances[member.userId] || 0;
            return (
              <div key={member.userId} className="group-card">
                <div className="avatar">{member.name.charAt(0).toUpperCase()}</div>
                <div className="group-info">
                  <div className="group-name">
                    {member.name} {member.userId === currentUserId && '(You)'}
                  </div>
                  <div className="group-meta">{member.email}</div>
                </div>
                <div className="group-balance">
                  {bal > 0 ? (
                    <div className="amount-stack">
                      <span className="amount">+{formatMoney(currency, bal)}</span>
                      <span className="amount-label">gets back</span>
                    </div>
                  ) : bal < 0 ? (
                    <div className="amount-stack owe">
                      <span className="amount">−{formatMoney(currency, bal)}</span>
                      <span className="amount-label">owes</span>
                    </div>
                  ) : (
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Settled up</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeSubTab === 'debts' && (
        <div className="debts-list">
          {debts.length === 0 ? (
            <div className="empty-state">
              <UserCheck size={40} />
              <h4>Everyone is settled up!</h4>
              <p style={{ fontSize: '12px', marginTop: '4px' }}>There are no pending debts in this group.</p>
            </div>
          ) : (
            debts.map((d) => {
              const debtor = getUserById(d.from);
              const creditor = getUserById(d.to);
              return (
                <div key={`${d.from}-${d.to}`} className="group-card" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div className="avatar sm">{debtor.name.charAt(0).toUpperCase()}</div>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>
                      {d.from === currentUserId ? 'You' : debtor.name} pay
                      {d.from === currentUserId ? '' : 's'}{' '}
                      <strong>{d.to === currentUserId ? 'you' : creditor.name}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <strong style={{ fontSize: '15px', color: 'var(--primary)' }}>
                      {formatMoney(currency, d.amount)}
                    </strong>
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                      onClick={() =>
                        openModal('settleUp', {
                          groupId: group.id,
                          paidByUserId: d.from,
                          paidToUserId: d.to,
                          amount: d.amount,
                        })
                      }
                    >
                      Settle
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeSubTab === 'members' && (
        <div>
          {isCreator && (
            <form onSubmit={handleAddMember} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input
                type="email"
                className="form-input"
                placeholder="Add member by email"
                value={newMemberEmail}
                onChange={(e) => setNewMemberEmail(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={busy}>
                <UserPlus size={16} />
              </button>
            </form>
          )}

          {group.members.map((member) => {
            const isSelf = member.userId === currentUserId;
            const isOwner = member.userId === group.createdByUserId;
            const canRemove = !isOwner && (isCreator || isSelf);

            return (
              <div key={member.userId} className="group-card">
                <div className="avatar">{member.name.charAt(0).toUpperCase()}</div>
                <div className="group-info">
                  <div className="group-name" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {member.name} {isSelf && '(You)'}
                    {isOwner && <Crown size={14} color="var(--text-secondary)" aria-label="Group creator" />}
                  </div>
                  <div className="group-meta">
                    {member.email} • joined {new Date(member.joinedAt).toLocaleDateString()}
                  </div>
                </div>
                {canRemove && (
                  <button
                    className="icon-btn"
                    onClick={() => handleRemoveMember(member)}
                    disabled={busy}
                    title={isSelf ? 'Leave group' : 'Remove member'}
                  >
                    {isSelf ? <LogOut size={16} color="var(--text-secondary)" /> : <Trash2 size={16} color="var(--text-secondary)" />}
                  </button>
                )}
              </div>
            );
          })}

          <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '8px' }}>
            Members must be settled up before they can leave or be removed.
            {!isCreator && ' Only the group creator can add or remove other members.'}
          </p>
        </div>
      )}
    </div>
  );
}
