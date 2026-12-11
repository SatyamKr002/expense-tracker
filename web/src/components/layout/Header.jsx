import { useExpense } from '../../context/useExpense';
import { useConfirm } from '../common/confirmContext';
import Select from '../common/Select';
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
    token,
    logoutUser,
    selectedGroupId,
    setSelectedGroupId,
    getGroupById,
    activeTab,
  } = useExpense();

  const confirm = useConfirm();
  const signedIn = Boolean(currentUser && token);

  const handleSignOut = async () => {
    const ok = await confirm({
      title: 'Sign out?',
      message: "You'll need to sign in again to see your expenses.",
      confirmLabel: 'Sign out',
      icon: LogOut,
    });
    if (ok) logoutUser();
  };

  const activeGroup = selectedGroupId ? getGroupById(selectedGroupId) : null;

  const currencies = ['₹', '$', '€', '£'];

  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || 'there';

  const TITLES = {
    groups: 'Your groups',
    friends: 'Balances',
    individual: 'Personal',
    activity: 'Activity',
  };

  return (
    <header className="app-header">
      <div className="header-user">
        {activeGroup ? (
          // The group's name is the heading of the card below, so the header only goes back
          <button className="icon-btn" onClick={() => setSelectedGroupId(null)} aria-label="Back to groups" title="Back to groups">
            <ChevronLeft size={20} />
          </button>
        ) : signedIn ? (
          <>
            <div className="avatar" aria-hidden="true">
              {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : '?'}
            </div>
            <div className="header-title-area">
              <span>Hi, {firstName}</span>
              <h1>{TITLES[activeTab] ?? 'Expense Tracker'}</h1>
            </div>
          </>
        ) : null}
      </div>

      <div className="header-actions">
        {/* Currency Switcher */}
        {signedIn && (
          <Select
            size="compact"
            align="end"
            ariaLabel="Currency"
            value={currency}
            onChange={setCurrency}
            options={currencies.map((c) => ({ value: c, label: c }))}
          />
        )}

        {/* Theme Switcher */}
        <button
          className="icon-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Desktop Frame Toggle */}
        <button
          className="icon-btn"
          onClick={() => setIsMobileFrame(!isMobileFrame)}
          title={isMobileFrame ? 'Expand layout' : 'Phone frame view'}
          aria-label={isMobileFrame ? 'Expand layout' : 'Phone frame view'}
        >
          {isMobileFrame ? <Maximize2 size={18} /> : <Minimize2 size={18} />}
        </button>

        {/* Logout */}
        {signedIn && (
          <button className="icon-btn" onClick={handleSignOut} title="Sign out" aria-label="Sign out">
            <LogOut size={18} />
          </button>
        )}
      </div>
    </header>
  );
}
