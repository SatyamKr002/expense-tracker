import { useState } from 'react';
import { useExpense } from '../../context/useExpense';
import { ArrowRight, Plus } from 'lucide-react';
import ErrorBanner from '../common/ErrorBanner';

export default function AuthScreen() {
  const { loginUser, registerUser } = useExpense();
  const [isRegister, setIsRegister] = useState(false);
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        if (!name || !email || !password) {
          throw new Error('Please fill in all registration fields.');
        }
        await registerUser(name, email, password);
      } else {
        if (!email || !password) {
          throw new Error('Please enter your email and password.');
        }
        await loginUser(email, password);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '8px 8px 24px', display: 'flex', flexDirection: 'column', minHeight: '100%', justifyContent: 'center' }}>
      <div className="avatar-stack" aria-hidden="true" style={{ marginBottom: '20px' }}>
        <div className="avatar tile-2" style={{ width: '40px', height: '40px', borderColor: 'var(--bg-app)', borderWidth: '3px' }} />
        <div className="avatar tile-1" style={{ width: '40px', height: '40px', borderColor: 'var(--bg-app)', borderWidth: '3px', marginLeft: '-12px' }} />
        <div
          className="avatar"
          style={{ width: '40px', height: '40px', borderColor: 'var(--bg-app)', borderWidth: '3px', marginLeft: '-12px', background: 'var(--primary)', color: 'var(--text-inverse)' }}
        >
          <Plus size={18} strokeWidth={2.4} />
        </div>
      </div>

      <h2 style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.8px', lineHeight: 1.15 }}>
        {isRegister ? 'Create your account.' : 'Split costs with friends, without the awkward maths.'}
      </h2>
      <p style={{ fontSize: '15px', color: 'var(--text-secondary)', marginTop: '10px', lineHeight: 1.5 }}>
        Trips, flats and dinners. Say it, split it, settle it.
      </p>

      <div style={{ marginTop: '28px' }}>
        <ErrorBanner message={error} />
      </div>

      <form onSubmit={handleSubmit}>
        {isRegister && (
          <div className="form-group">
            <label className="form-label" htmlFor="auth-name">
              Full name
            </label>
            <input
              id="auth-name"
              type="text"
              className="form-input"
              placeholder="e.g. Alex Johnson"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required={isRegister}
            />
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="auth-email">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            className="form-input"
            placeholder="name@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="auth-password">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            className="form-input"
            placeholder="••••••••"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={isRegister ? 8 : undefined}
            required
          />
          {isRegister && <div className="form-hint">At least 8 characters.</div>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" style={{ height: '52px', marginTop: '4px' }} disabled={loading}>
          {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} <ArrowRight size={16} />
        </button>
      </form>

      <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '14px', color: 'var(--text-secondary)' }}>
        {isRegister ? 'Already have an account? ' : 'New here? '}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setIsRegister(!isRegister);
            setError('');
          }}
        >
          {isRegister ? 'Sign in' : 'Create an account'}
        </button>
      </p>
    </div>
  );
}
