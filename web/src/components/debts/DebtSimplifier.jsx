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
        style={{
          justifyContent: 'space-between',
          borderColor: isUserDebtor ? 'var(--danger-border)' : isUserCreditor ? 'var(--success-border)' : 'var(--border-color)',
          backgroundColor: isUserDebtor ? 'var(--danger-light)' : isUserCreditor ? 'var(--success-light)' : 'var(--bg-card)',
        }}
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
              fontSize: '16px',
              fontWeight: 800,
              color: isUserDebtor ? 'var(--danger)' : isUserCreditor ? 'var(--success)' : 'var(--text-primary)',
            }}
          >
            {formatMoney(currency, debt.amount)}
          </div>
          <button
            className="btn btn-primary"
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
      <div className="balance-summary-card" style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Scale size={28} />
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Balances</h2>
            <p style={{ fontSize: '12px', opacity: 0.9 }}>Fewest payments needed to settle every group</p>
          </div>
        </div>
        <div style={{ marginTop: '16px' }}>
          <span style={{ fontSize: '12px', opacity: 0.85 }}>Your net across all groups</span>
          <div style={{ fontSize: '26px', fontWeight: 800 }}>
            {myNet > 0 ? 'You are owed ' : myNet < 0 ? 'You owe ' : 'All settled '}
            {myNet !== 0 && formatMoney(currency, myNet)}
          </div>
        </div>
      </div>

      {debts.length === 0 ? (
        <div className="empty-state">
          <CheckCircle size={48} color="var(--success)" />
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
