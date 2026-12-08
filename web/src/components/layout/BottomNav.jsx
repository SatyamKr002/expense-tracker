import { useExpense } from '../../context/useExpense';
import { Users, ArrowLeftRight, User, Clock } from 'lucide-react';

const TABS = [
  ['groups', 'Groups', Users],
  ['friends', 'Balances', ArrowLeftRight],
  ['individual', 'Personal', User],
  ['activity', 'Activity', Clock],
];

export default function BottomNav() {
  const { activeTab, setActiveTab, selectedGroupId, setSelectedGroupId } = useExpense();

  const handleTabClick = (tab) => {
    setSelectedGroupId(null);
    setActiveTab(tab);
  };

  return (
    <nav className="bottom-nav" aria-label="Main">
      {TABS.map(([key, label, Icon]) => {
        // Inside a group the Groups tab stays highlighted: it is where the group lives
        const active = selectedGroupId ? key === 'groups' : activeTab === key;
        return (
          <button
            key={key}
            className={`nav-item ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={() => handleTabClick(key)}
          >
            <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
