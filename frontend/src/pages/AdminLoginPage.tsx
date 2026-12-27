import { useState } from 'react';
import { Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { loginAdmin } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const setAdmin = useAuthStore((s) => s.setAdmin);
  const [email, setEmail] = useState('admin@memyara.local');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const profile = await loginAdmin(email.trim(), password);
      setAdmin(profile);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="admin-auth-shell">
      <div className="admin-auth-card">
        <div className="admin-auth-header">
          <Lock size={20} strokeWidth={1.5} className="text-brand" />
          <h1>Seller Admin</h1>
          <p>Sign in to manage catalogue products, categories, and inventory.</p>
        </div>

        <form onSubmit={handleSubmit} className="stack-form">
          <div className="field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="inline-alert inline-alert-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="button-primary w-full justify-center" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="demo-credentials-box">
          <strong>Local demo credentials</strong>
          <div>Email: <code>admin@memyara.local</code></div>
          <div>Password: <code>Admin@12345</code></div>
        </div>

        <Link to="/" className="text-link back-store-link">
          ← Back to storefront
        </Link>
      </div>
    </div>
  );
}
