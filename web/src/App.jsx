import { ExpenseProvider } from './context/ExpenseContext';
import { useExpense } from './context/useExpense';
import MobileFrame from './components/layout/MobileFrame';
import AuthScreen from './components/auth/AuthScreen';
import GroupList from './components/groups/GroupList';
import GroupDetail from './components/groups/GroupDetail';
import DebtSimplifier from './components/debts/DebtSimplifier';
import IndividualExpenses from './components/individual/IndividualExpenses';
import ActivityLog from './components/activity/ActivityLog';
import AddExpenseModal from './components/expenses/AddExpenseModal';
import SettleUpModal from './components/expenses/SettleUpModal';
import CreateGroupModal from './components/groups/CreateGroupModal';
import EditPersonalExpenseModal from './components/individual/EditPersonalExpenseModal';
import RenameGroupModal from './components/groups/RenameGroupModal';
import ErrorBanner from './components/common/ErrorBanner';
import { ConfirmProvider } from './components/common/ConfirmDialog';

function MainAppContent() {
  const { currentUser, token, restoringSession, activeTab, selectedGroupId, activeModal, loadError, refreshAll } =
    useExpense();

  if (restoringSession) {
    return <MobileFrame />;
  }

  if (!currentUser || !token) {
    return (
      <MobileFrame>
        <AuthScreen />
      </MobileFrame>
    );
  }

  const renderActiveView = () => {
    if (selectedGroupId) return <GroupDetail />;

    switch (activeTab) {
      case 'friends':
        return <DebtSimplifier />;
      case 'individual':
        return <IndividualExpenses />;
      case 'activity':
        return <ActivityLog />;
      case 'groups':
      default:
        return <GroupList />;
    }
  };

  return (
    <MobileFrame>
      {loadError && (
        <div onClick={refreshAll} style={{ cursor: 'pointer' }} title="Click to retry">
          <ErrorBanner message={`${loadError} (tap to retry)`} />
        </div>
      )}

      {renderActiveView()}

      {activeModal === 'addExpense' && <AddExpenseModal />}
      {activeModal === 'settleUp' && <SettleUpModal />}
      {activeModal === 'createGroup' && <CreateGroupModal />}
      {activeModal === 'editPersonal' && <EditPersonalExpenseModal />}
      {activeModal === 'renameGroup' && <RenameGroupModal />}
    </MobileFrame>
  );
}

export default function App() {
  return (
    <ExpenseProvider>
      <ConfirmProvider>
        <MainAppContent />
      </ConfirmProvider>
    </ExpenseProvider>
  );
}
