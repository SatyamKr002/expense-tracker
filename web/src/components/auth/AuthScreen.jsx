import { useState } from 'react';
import { useExpense } from '../../context/useExpense';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import Logo from '../common/Logo';
import ErrorBanner from '../common/ErrorBanner';

export default function AuthScreen() {
  const { loginUser, registerUser } = useExpense();
  const [isRegister, setIsRegister] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="auth-screen">
      <div className="auth-hero">
        <div className="auth-hero-logo">
          <Logo size={80} />
        </div>
        <h1>Expense Tracker</h1>
        <p>Split bills. Stay friends.</p>
      </div>

      <div className="auth-body">
        <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>

        <form onSubmit={handleSubmit}>
          <ErrorBanner message={error} />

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
            <div className="password-field">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                placeholder="••••••••"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={isRegister ? 8 : undefined}
                required
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {isRegister && <div className="form-hint">At least 8 characters.</div>}
          </div>

          <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={loading}>
            {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} <ArrowRight size={16} />
          </button>
        </form>

        <p className="auth-switch">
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
    </div>
  );
}
