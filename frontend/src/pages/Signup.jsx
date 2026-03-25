/**
 * Signup Page
 * New user registration with full client-side validation
 */

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { signup } from '../services/api';

export default function Signup() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Name is required';
    else if (formData.name.trim().length < 2) errs.name = 'Name must be at least 2 characters';
    if (!formData.email.trim()) errs.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) errs.email = 'Invalid email format';
    if (!formData.password) errs.password = 'Password is required';
    else if (formData.password.length < 6) errs.password = 'Password must be at least 6 characters';
    return errs;
  };

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors(prev => ({ ...prev, [e.target.name]: '' }));
    setApiError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setLoading(true);
    try {
      const data = await signup(formData.name, formData.email, formData.password);
      if (data.success) {
        localStorage.setItem('auth_token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/dashboard');
      } else {
        setApiError(data.message || 'Signup failed');
      }
    } catch (err) {
      setApiError(err.response?.data?.message || 'Connection error. Is Flask running?');
    } finally {
      setLoading(false);
    }
  };

  const passwordStrength = (pw) => {
    if (!pw) return null;
    if (pw.length < 6) return { level: 'weak', color: '#ef4444', width: '25%' };
    if (pw.length < 10 || !/[A-Z]/.test(pw) || !/\d/.test(pw))
      return { level: 'fair', color: '#f59e0b', width: '60%' };
    return { level: 'strong', color: '#22c55e', width: '100%' };
  };

  const strength = passwordStrength(formData.password);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      background: 'var(--bg-primary)',
      position: 'relative',
      overflow: 'hidden'
    }}>
      <div style={{
        position: 'absolute', top: '30%', left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '500px', height: '500px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(59,130,246,0.06) 0%, transparent 70%)',
        pointerEvents: 'none'
      }}/>

      <div style={{ width: '100%', maxWidth: '420px', animation: 'fadeIn 0.5s ease' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '40px', height: '40px', background: 'var(--accent-primary)',
              borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                <circle cx="12" cy="12" r="3"/>
                <path d="M20.188 10.934c.423.658.422 1.474 0 2.132C18.768 15.37 15.636 19.5 12 19.5c-3.636 0-6.768-4.13-8.188-6.434a2 2 0 0 1 0-2.132C5.232 8.63 8.364 4.5 12 4.5c3.636 0 6.768 4.13 8.188 6.434z"/>
              </svg>
            </div>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: '700', fontSize: '1.3rem', color: 'var(--text-primary)' }}>
              EdgeWatch
            </span>
          </Link>
        </div>

        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-xl)',
          padding: '36px 32px'
        }}>
          <h2 style={{
            fontFamily: 'var(--font-display)', fontWeight: '700',
            fontSize: '1.4rem', letterSpacing: '-0.02em', marginBottom: '6px'
          }}>Create account</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '28px' }}>
            Start monitoring in minutes
          </p>

          {apiError && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: 'var(--radius-md)', padding: '12px 14px', marginBottom: '20px',
              fontSize: '0.85rem', color: '#f87171', animation: 'fadeIn 0.3s ease'
            }}>
              {apiError}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className="form-group">
              <label className="form-label">Full name</label>
              <input
                type="text" name="name" value={formData.name}
                onChange={handleChange} placeholder="Alex Johnson"
                className="form-input" autoComplete="name"
              />
              {errors.name && <span className="form-error">{errors.name}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email" name="email" value={formData.email}
                onChange={handleChange} placeholder="you@example.com"
                className="form-input" autoComplete="email"
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password" name="password" value={formData.password}
                onChange={handleChange} placeholder="Min. 6 characters"
                className="form-input" autoComplete="new-password"
              />
              {/* Password strength bar */}
              {formData.password && (
                <div style={{ marginTop: '6px' }}>
                  <div style={{
                    height: '3px', background: 'var(--bg-secondary)',
                    borderRadius: '2px', overflow: 'hidden'
                  }}>
                    <div style={{
                      height: '100%', width: strength?.width || '0%',
                      background: strength?.color, transition: 'all 0.3s ease',
                      borderRadius: '2px'
                    }}/>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: strength?.color, marginTop: '3px', display: 'block' }}>
                    {strength?.level} password
                  </span>
                </div>
              )}
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              style={{ marginTop: '4px', padding: '13px' }}
              disabled={loading}
            >
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
                  <span style={{
                    width: '16px', height: '16px',
                    border: '2px solid rgba(255,255,255,0.3)',
                    borderTopColor: 'white', borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite', display: 'inline-block'
                  }}/>
                  Creating account...
                </span>
              ) : 'Create account'}
            </button>
          </form>
        </div>

        <p style={{
          textAlign: 'center', marginTop: '20px',
          fontSize: '0.875rem', color: 'var(--text-secondary)'
        }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent-secondary)', textDecoration: 'none', fontWeight: '500' }}>
            Sign in
          </Link>
        </p>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
