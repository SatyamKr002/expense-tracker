import { useRef, useState } from 'react';
import {
  Plus,
  Receipt,
  Trash2,
  UserCheck,
  UserPlus,
  UserMinus,
  LogOut,
  Crown,
  ChevronRight,
  MoreHorizontal,
  Pencil,
} from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';
import { tileClass } from '../../utils/tiles';
import ErrorBanner from '../common/ErrorBanner';
import { useConfirm } from '../common/confirmContext';
import { usePopover } from '../common/usePopover';
import InfiniteScroll from '../common/InfiniteScroll';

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
    getGroupExpensesTotal,
    loadMoreGroupExpenses,
    getGroupSettlements,
    deleteSettlement,
    deleteGroup,
    getGroupBalances,
    getGroupDebts,
    currency,
    currentUserId,
    openModal,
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
  const expensesTotal = getGroupExpensesTotal(group.id);
  const settlements = getGroupSettlements(group.id);
  const totalGroupSpend = group.totalSpent ?? expenses.reduce((sum, e) => sum + e.amount, 0);
  const nameOf = (userId) => (userId === currentUserId ? 'you' : getUserById(userId).name);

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

  const handleDeleteGroup = async () => {
    const expenseCount = group.expenseCount ?? expensesTotal;
    const parts = [
      `${expenseCount} ${expenseCount === 1 ? 'expense' : 'expenses'}`,
      settlements.length > 0 && `${settlements.length} ${settlements.length === 1 ? 'payment' : 'payments'}`,
    ].filter(Boolean);
    const ok = await confirm({
      title: `Delete "${group.name}"?`,
      message: `All ${parts.join(' and ')} will be removed for everyone in the group. This can't be undone.`,
      confirmLabel: 'Delete group',
      danger: true,
      icon: Trash2,
    });
    if (!ok) return;
    run(() => deleteGroup(group.id));
  };

  const handleDeleteSettlement = async (s) => {
    const ok = await confirm({
      title: 'Delete this payment?',
      message: `${formatMoney(currency, s.amount)} from ${nameOf(s.paidByUserId)} to ${nameOf(s.paidToUserId)} will be removed and balances recalculated.`,
      confirmLabel: 'Delete',
      danger: true,
      icon: Trash2,
    });
    if (!ok) return;
    run(() => deleteSettlement(group.id, s.id));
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
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 style={{ fontSize: '18px', fontWeight: 800, overflowWrap: 'anywhere' }}>{group.name}</h1>
            <p>
              {group.members.length} {group.members.length === 1 ? 'person' : 'people'} ·{' '}
              {formatMoney(currency, totalGroupSpend)} spent
            </p>
          </div>
          {isCreator && (
            <GroupMenu
              settled={debts.length === 0}
              onRename={() => openModal('renameGroup', { groupId: group.id })}
              onDelete={handleDeleteGroup}
            />
          )}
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
              // Same rule as the server: the payer or the group creator.
              const canEdit = isPayer || isCreator;
              const Row = canEdit ? 'button' : 'div';

              return (
                <Row
                  key={exp.id}
                  {...(canEdit && {
                    type: 'button',
                    className: 'group-card clickable row-btn',
                    onClick: () => openModal('addExpense', { groupId: group.id, expense: exp }),
                    'aria-label': `Edit ${exp.description}, ${formatMoney(currency, exp.amount)}`,
                  })}
                  {...(!canEdit && { className: 'group-card' })}
                >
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
                    {canEdit && <ChevronRight size={18} className="row-chevron" aria-hidden="true" />}
                  </div>
                </Row>
              );
            })
          )}
          {expenses.length > 0 && (
            <InfiniteScroll
              shown={expenses.length}
              total={expensesTotal}
              onLoadMore={() => loadMoreGroupExpenses(group.id)}
            />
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

          {settlements.length > 0 && (
            <>
              <div className="section-head" style={{ marginTop: '20px', alignItems: 'baseline' }}>
                <h2>Payments</h2>
                <span className="muted-small">recorded so far</span>
              </div>
              {settlements.map((s) => {
                const canDelete = isCreator || s.paidByUserId === currentUserId || s.paidToUserId === currentUserId;
                const Row = canDelete ? 'button' : 'div';
                const payer = getUserById(s.paidByUserId);
                const label = `${s.paidByUserId === currentUserId ? 'You' : payer.name} paid ${nameOf(s.paidToUserId)}`;
                return (
                  <Row
                    key={s.id}
                    className={`group-card ${canDelete ? 'clickable row-btn' : ''}`}
                    {...(canDelete && {
                      type: 'button',
                      onClick: () => handleDeleteSettlement(s),
                      disabled: busy,
                      'aria-label': `${label}, ${formatMoney(currency, s.amount)}. Delete payment`,
                    })}
                  >
                    <div className={`avatar sm ${tileClass(s.paidByUserId)}`}>{payer.name.charAt(0).toUpperCase()}</div>
                    <div className="group-info">
                      <div className="group-name" style={{ fontWeight: 600 }}>
                        <strong>{s.paidByUserId === currentUserId ? 'You' : payer.name}</strong> paid{' '}
                        <strong>{nameOf(s.paidToUserId)}</strong>
                      </div>
                      <div className="group-meta">
                        {new Date(s.createdAt).toLocaleString(undefined, {
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <strong style={{ fontSize: '14px', whiteSpace: 'nowrap' }}>{formatMoney(currency, s.amount)}</strong>
                    {canDelete && <ChevronRight size={18} className="row-chevron" aria-hidden="true" />}
                  </Row>
                );
              })}
            </>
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
                    {member.email} · joined {new Date(member.joinedAt).toLocaleDateString()}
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

function GroupMenu({ settled, onRename, onDelete }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const popRef = useRef(null);
  usePopover(open, setOpen, wrapRef, popRef);

  const pick = (action) => {
    setOpen(false);
    action();
  };

  return (
    <div className="menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`icon-btn ${open ? 'pressed' : ''}`}
        aria-label="Group options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="menu-pop" role="menu" ref={popRef} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          <button type="button" role="menuitem" className="menu-item" onClick={() => pick(onRename)}>
            <Pencil size={17} /> Rename group
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-item danger"
            aria-disabled={!settled}
            onClick={() => settled && pick(onDelete)}
          >
            <Trash2 size={17} />
            <span>
              Delete group
              {!settled && <small>Everyone must be settled up first</small>}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
