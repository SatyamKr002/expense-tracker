import { useExpense } from '../../context/useExpense';
import { Sun, Moon, Maximize2, Minimize2, ChevronLeft, LogOut } from 'lucide-react';

export default function Header() {
  const {
    theme,
    toggleTheme,
    currency,
    setCurrency,
    isMobileFrame,
    setIsMobileFrame,
    currentUser,
    logoutUser,
    selectedGroupId,
    setSelectedGroupId,
    getGroupById,
    activeTab,
  } = useExpense();

  const activeGroup = selectedGroupId ? getGroupById(selectedGroupId) : null;

  const currencies = ['₹', '$', '€', '£'];

  const getHeaderTitle = () => {
    if (activeGroup) return activeGroup.name;
    switch (activeTab) {
      case 'groups':
        return 'Group Expenses';
      case 'friends':
        return 'Balances & Debts';
      case 'individual':
        return 'Personal Budget';
      case 'activity':
        return 'Activity History';
      default:
        return 'Expense Tracker';
    }
  };

  return (
    <header className="app-header">
      <div className="header-user">
        {selectedGroupId ? (
          <button
            className="icon-btn"
            onClick={() => setSelectedGroupId(null)}
            title="Back to Groups"
          >
            <ChevronLeft size={20} />
          </button>
        ) : currentUser ? (
          <div className="avatar" title={currentUser.name}>
            {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : '⚡'}
          </div>
        ) : null}

        <div className="header-title-area">
          <h1>{getHeaderTitle()}</h1>
          <span>
            {activeGroup
              ? `${activeGroup.members?.length || 1} members`
              : currentUser
              ? `Logged in as ${currentUser.name}`
              : 'Sign in to sync'}
          </span>
        </div>
      </div>

      <div className="header-actions">
        {/* Currency Switcher */}
        <select
          className="form-select"
          style={{ padding: '4px 8px', fontSize: '13px', width: 'auto', borderRadius: '20px' }}
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {currencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {/* Theme Switcher */}
        <button
          className="icon-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={18} color="#f59e0b" /> : <Moon size={18} color="#6366f1" />}
        </button>

        {/* Desktop Frame Toggle */}
        <button
          className="icon-btn"
          onClick={() => setIsMobileFrame(!isMobileFrame)}
          title={isMobileFrame ? 'Expand Layout' : 'Mobile Frame View'}
        >
          {isMobileFrame ? <Maximize2 size={18} /> : <Minimize2 size={18} />}
        </button>

        {/* Logout */}
        {currentUser && (
          <button className="icon-btn" onClick={logoutUser} title="Sign Out">
            <LogOut size={18} color="var(--danger)" />
          </button>
        )}
      </div>
    </header>
  );
}
