import { useState } from 'react';
import { Plus, Receipt, Trash2, UserCheck, UserPlus, UserMinus, LogOut, Crown } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';
import { tileClass } from '../../utils/tiles';
import ErrorBanner from '../common/ErrorBanner';
import { useConfirm } from '../common/confirmContext';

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
    getGroupBalances,
    getGroupDebts,
    currency,
    currentUserId,
    openModal,
    deleteExpense,
    addMemberByEmail,
    removeMember,
  } = useExpense();
  const confirm = useConfirm();

  const [activeSubTab, setActiveSubTab] = useState('expenses');
  const [error, setError] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const group = getGroupById(selectedGroupId);
  if (!group) return <div className="empty-state">Loading group…</div>;

  const isCreator = group.createdByUserId === currentUserId;
  const expenses = getGroupExpenses(group.id);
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

  const handleDeleteExpense = async (expense) => {
    const ok = await confirm({
      title: 'Delete expense?',
      message: `"${expense.description}" will be deleted for everyone in this group, and balances will be recalculated.`,
      confirmLabel: 'Delete',
      danger: true,
      icon: Trash2,
    });
    if (!ok) return;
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

  const handleRemoveMember = async (member) => {
    const leaving = member.userId === currentUserId;
    const ok = await confirm(
      leaving
        ? {
            title: 'Leave group?',
            message: `You'll no longer see "${group.name}" or its expenses.`,
            confirmLabel: 'Leave',
            danger: true,
            icon: LogOut,
          }
        : {
            title: `Remove ${member.name}?`,
            message: `${member.name} will be removed from "${group.name}".`,
            confirmLabel: 'Remove',
            danger: true,
            icon: UserMinus,
          },
    );
    if (!ok) return;
    run(() => removeMember(group.id, member.userId));
  };

  return (
    <div className="group-detail-container">
      <div className="balance-summary-card">
        <div className="hero-group">
          <div className="avatar-stack" aria-hidden="true">
            {group.members.slice(0, 4).map((m) => (
              <div key={m.userId} className={`avatar ${tileClass(m.userId)}`}>
                {m.name.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontSize: '18px', fontWeight: 800 }}>{group.name}</h1>
            <p>
              {group.members.length} {group.members.length === 1 ? 'person' : 'people'} ·{' '}
              {formatMoney(currency, totalGroupSpend)} spent
            </p>
          </div>
        </div>

        <div className="summary-label">
          {myBalance > 0.004 ? "You're owed" : myBalance < -0.004 ? 'You owe' : "You're settled up"}
        </div>
        <div className={`summary-amount ${myBalance < -0.004 ? 'owe' : ''}`}>{formatMoney(currency, myBalance)}</div>

        <div className="hero-actions">
          <button className="btn btn-primary" onClick={() => openModal('addExpense', { groupId: group.id })}>
            <Plus size={16} /> Add expense
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => openModal('settleUp', { groupId: group.id })}
            disabled={debts.length === 0}
            title={debts.length === 0 ? 'Everyone is settled up' : undefined}
          >
            Settle up
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="seg" role="tablist" aria-label="Group sections">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={activeSubTab === key}
            className={activeSubTab === key ? 'active' : ''}
            onClick={() => setActiveSubTab(key)}
          >
            {label}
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
                <div key={exp.id} className="group-card">
                  <div className="group-icon">
                    <Receipt size={20} />
                  </div>
                  <div className="group-info">
                    <div className="group-name">{exp.description}</div>
                    <div className="group-meta">
                      {isPayer ? 'You' : payer.name} paid {formatMoney(currency, exp.amount)} ·{' '}
                      {new Date(exp.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                      <div className="balance-tag">not involved</div>
                    )}
                    {canDelete && (
                      <button
                        className="icon-btn sm"
                        onClick={() => handleDeleteExpense(exp)}
                        disabled={busy}
                        title="Delete expense"
                        aria-label={`Delete ${exp.description}`}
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
                <div className={`avatar ${tileClass(member.userId)}`}>{member.name.charAt(0).toUpperCase()}</div>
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
                    <div className={`avatar sm ${tileClass(d.from)}`}>{debtor.name.charAt(0).toUpperCase()}</div>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>
                      {d.from === currentUserId ? 'You' : debtor.name} pay
                      {d.from === currentUserId ? '' : 's'}{' '}
                      <strong>{d.to === currentUserId ? 'you' : creditor.name}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <strong style={{ fontSize: '15px', fontWeight: 800, color: d.from === currentUserId ? 'var(--danger)' : 'var(--text-primary)' }}>
                      {formatMoney(currency, d.amount)}
                    </strong>
                    <button
                      className={`btn sm ${d.from === currentUserId ? 'btn-primary' : 'btn-secondary'}`}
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
              <button type="submit" className="btn btn-primary" disabled={busy} aria-label="Add member" style={{ padding: '0 16px' }}>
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
                <div className={`avatar ${tileClass(member.userId)}`}>{member.name.charAt(0).toUpperCase()}</div>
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
                    className="icon-btn sm"
                    aria-label={isSelf ? 'Leave group' : `Remove ${member.name}`}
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

          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '8px 4px 0' }}>
            Members must be settled up before they can leave or be removed.
            {!isCreator && ' Only the group creator can add or remove other members.'}
          </p>
        </div>
      )}
    </div>
  );
}
