import { Scale, ArrowRight, CheckCircle, HandCoins } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';

/**
 * Settle-up plan across all of the user's groups. Debts are kept per group
 * because a settlement is always recorded inside one group.
 */
export default function DebtSimplifier() {
  const { groups, getGroupDebts, getGroupBalances, getUserById, currency, currentUserId, openModal } =
    useExpense();

  const debts = groups.flatMap((g) => getGroupDebts(g.id).map((d) => ({ ...d, groupName: g.name })));
  const mine = debts.filter((d) => d.from === currentUserId || d.to === currentUserId);
  const others = debts.filter((d) => d.from !== currentUserId && d.to !== currentUserId);

  const myNet = groups.reduce((sum, g) => sum + (getGroupBalances(g.id)[currentUserId] || 0), 0);

  const renderDebt = (debt) => {
    const isUserDebtor = debt.from === currentUserId;
    const isUserCreditor = debt.to === currentUserId;
    const debtor = getUserById(debt.from);
    const creditor = getUserById(debt.to);

    return (
      <div
        key={`${debt.groupId}-${debt.from}-${debt.to}`}
        className="group-card"
        style={{ justifyContent: 'space-between' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
          <div className="avatar">{debtor.name.charAt(0).toUpperCase()}</div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700 }}>{isUserDebtor ? 'You' : debtor.name}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              pay{isUserDebtor ? '' : 's'} <ArrowRight size={12} /> {isUserCreditor ? 'you' : creditor.name} • {debt.groupName}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              fontSize: '15px',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              color: isUserDebtor ? 'var(--danger)' : 'var(--text-primary)',
            }}
          >
            {isUserDebtor ? '−' : isUserCreditor ? '+' : ''}
            {formatMoney(currency, debt.amount)}
          </div>
          <button
            className={isUserDebtor ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '6px 12px', fontSize: '12px' }}
            onClick={() =>
              openModal('settleUp', {
                groupId: debt.groupId,
                paidByUserId: debt.from,
                paidToUserId: debt.to,
                amount: debt.amount,
              })
            }
          >
            <HandCoins size={14} /> Settle
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="debt-simplifier-container">
      <div className="balance-summary-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Scale size={24} color="var(--text-secondary)" />
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Balances</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Fewest payments needed to settle every group</p>
          </div>
        </div>
        <div style={{ marginTop: '16px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Your net across all groups</span>
          <div style={{ fontSize: '24px', fontWeight: 700, color: myNet < 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
            {myNet > 0 ? 'You are owed ' : myNet < 0 ? 'You owe ' : 'All settled '}
            {myNet !== 0 && formatMoney(currency, myNet)}
          </div>
        </div>
      </div>

      {debts.length === 0 ? (
        <div className="empty-state">
          <CheckCircle size={48} color="var(--text-secondary)" />
          <h3>All debts are settled!</h3>
          <p style={{ fontSize: '13px', marginTop: '4px' }}>No one owes anyone anything in your groups.</p>
        </div>
      ) : (
        <>
          <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px' }}>
            Your payments ({mine.length})
          </h3>
          {mine.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Nothing for you to pay or collect.
            </p>
          ) : (
            mine.map(renderDebt)
          )}

          {others.length > 0 && (
            <>
              <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '24px 0 12px 0' }}>
                Between other members ({others.length})
              </h3>
              {others.map(renderDebt)}
            </>
          )}
        </>
      )}
    </div>
  );
}
