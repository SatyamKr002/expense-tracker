import { useExpense } from '../../context/useExpense';
import Header from './Header';
import BottomNav from './BottomNav';
import { ConfirmDialogHost } from '../common/ConfirmDialog';
import ToastHost from '../common/Toast';

export default function MobileFrame({ children }) {
  const { isMobileFrame, currentUser, token } = useExpense();
  const signedIn = Boolean(currentUser && token);

  return (
    <div className="app-viewport">
      <div className={`mobile-device-frame ${!isMobileFrame ? 'full-width-mode' : ''} ${signedIn ? '' : 'signed-out'}`}>
        {isMobileFrame && (
          <div className="notch-container">
            <div className="notch" />
          </div>
        )}
        <Header />
        <div className="app-body">
          <main className="scrollable-content">{children}</main>
        </div>
        {signedIn && <div className="nav-blur" aria-hidden="true" />}
        {signedIn && <BottomNav />}
        {signedIn && <ToastHost />}
        <ConfirmDialogHost />
      </div>
    </div>
  );
}
