import { useExpense } from '../../context/useExpense';
import { Users, Scale, Plus, User, Clock } from 'lucide-react';

export default function BottomNav() {
  const { activeTab, setActiveTab, setSelectedGroupId, openModal } = useExpense();

  const handleTabClick = (tab) => {
    setSelectedGroupId(null);
    setActiveTab(tab);
  };

  return (
    <nav className="bottom-nav">
      <button
        className={`nav-item ${activeTab === 'groups' ? 'active' : ''}`}
        onClick={() => handleTabClick('groups')}
      >
        <Users size={22} />
        <span>Groups</span>
      </button>

      <button
        className={`nav-item ${activeTab === 'friends' ? 'active' : ''}`}
        onClick={() => handleTabClick('friends')}
      >
        <Scale size={22} />
        <span>Balances</span>
      </button>

      {/* Central Animated Floating Add Button */}
      <div className="nav-fab-wrap">
        <button
          className="fab-btn"
          onClick={() => openModal('addExpense')}
          title="Add Expense"
        >
          <Plus size={26} strokeWidth={2.5} />
        </button>
      </div>

      <button
        className={`nav-item ${activeTab === 'individual' ? 'active' : ''}`}
        onClick={() => handleTabClick('individual')}
      >
        <User size={22} />
        <span>Personal</span>
      </button>

      <button
        className={`nav-item ${activeTab === 'activity' ? 'active' : ''}`}
        onClick={() => handleTabClick('activity')}
      >
        <Clock size={22} />
        <span>Activity</span>
      </button>
    </nav>
  );
}
