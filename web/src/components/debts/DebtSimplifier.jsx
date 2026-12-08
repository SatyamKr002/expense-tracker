import { CheckCircle } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney } from '../../utils/money';
import { tileClass } from '../../utils/tiles';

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
      <div key={`${debt.groupId}-${debt.from}-${debt.to}`} className="group-card">
        <div className={`avatar ${tileClass(debt.from)}`}>{debtor.name.charAt(0).toUpperCase()}</div>
        <div className="group-info">
          <div className="group-name">
            {isUserDebtor ? 'You pay' : `${debtor.name} pays`} {isUserCreditor ? 'you' : creditor.name}
          </div>
          <div className="group-meta">{debt.groupName}</div>
        </div>
        <div className={`amount-stack ${isUserDebtor ? 'owe' : ''}`}>
          <span className="amount">
            {isUserDebtor ? '−' : isUserCreditor ? '+' : ''}
            {formatMoney(currency, debt.amount)}
          </span>
        </div>
        <button
          className={`btn sm ${isUserDebtor ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() =>
            openModal('settleUp', {
              groupId: debt.groupId,
              paidByUserId: debt.from,
              paidToUserId: debt.to,
              amount: debt.amount,
            })
          }
        >
          Settle
        </button>
      </div>
    );
  };

  return (
    <div className="debt-simplifier-container">
      <div className="balance-summary-card">
        <div className="summary-label">
          {myNet > 0.004 ? "Across all groups, you're owed" : myNet < -0.004 ? 'Across all groups, you owe' : "You're all settled up"}
        </div>
        <div className={`summary-amount ${myNet < -0.004 ? 'owe' : ''}`}>{formatMoney(currency, myNet)}</div>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '6px' }}>
          The fewest payments that settle every group.
        </p>
      </div>

      {debts.length === 0 ? (
        <div className="empty-state">
          <CheckCircle size={48} color="var(--text-secondary)" />
          <h3>All debts are settled!</h3>
          <p style={{ fontSize: '13px', marginTop: '4px' }}>No one owes anyone anything in your groups.</p>
        </div>
      ) : (
        <>
          <div className="section-head">
            <h2>Your payments</h2>
          </div>
          {mine.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 4px 16px' }}>
              Nothing for you to pay or collect.
            </p>
          ) : (
            mine.map(renderDebt)
          )}

          {others.length > 0 && (
            <>
              <div className="section-head" style={{ marginTop: '22px' }}>
                <h2>Between others</h2>
              </div>
              {others.map(renderDebt)}
            </>
          )}
        </>
      )}
    </div>
  );
}
