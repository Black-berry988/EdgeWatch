/**
 * Landing Page
 * Entry point for the application — clean hero with login/signup CTAs
 */

import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';

export default function Landing() {
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    if (localStorage.getItem('auth_token')) {
      navigate('/dashboard');
    }
  }, [navigate]);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--bg-primary)',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Background gradient blobs */}
      <div style={{
        position: 'absolute',
        top: '-20%',
        left: '-10%',
        width: '600px',
        height: '600px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(59, 130, 246, 0.08) 0%, transparent 70%)',
        pointerEvents: 'none'
      }}/>
      <div style={{
        position: 'absolute',
        bottom: '-10%',
        right: '-5%',
        width: '400px',
        height: '400px',
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(59, 130, 246, 0.05) 0%, transparent 70%)',
        pointerEvents: 'none'
      }}/>

      {/* Navbar */}
      <header style={{
        padding: '20px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'relative',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '36px', height: '36px',
            background: 'var(--accent-primary)',
            borderRadius: '10px',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <circle cx="12" cy="12" r="3"/>
              <path d="M20.188 10.934c.423.658.422 1.474 0 2.132C18.768 15.37 15.636 19.5 12 19.5c-3.636 0-6.768-4.13-8.188-6.434a2 2 0 0 1 0-2.132C5.232 8.63 8.364 4.5 12 4.5c3.636 0 6.768 4.13 8.188 6.434z"/>
            </svg>
          </div>
          <span style={{
            fontFamily: 'var(--font-display)',
            fontWeight: '700',
            fontSize: '1.2rem',
            letterSpacing: '-0.02em'
          }}>EdgeWatch</span>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/login')}>
            Sign in
          </button>
          <button className="btn btn-primary" onClick={() => navigate('/signup')}>
            Get started
          </button>
        </div>
      </header>

      {/* Hero */}
      <main style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 24px',
        textAlign: 'center',
        position: 'relative',
        zIndex: 10
      }}>
        {/* Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '5px 14px',
          borderRadius: '999px',
          background: 'var(--accent-subtle)',
          border: '1px solid rgba(59, 130, 246, 0.25)',
          marginBottom: '32px',
          animation: 'fadeIn 0.5s ease'
        }}>
          <span style={{ color: 'var(--accent-secondary)', fontSize: '0.75rem', fontWeight: '500' }}>
            ● Edge AI Powered
          </span>
        </div>

        {/* Title */}
        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontWeight: '800',
          fontSize: 'clamp(2.4rem, 6vw, 4.5rem)',
          letterSpacing: '-0.04em',
          lineHeight: '1.1',
          maxWidth: '700px',
          marginBottom: '20px',
          animation: 'fadeIn 0.6s ease 0.1s both'
        }}>
          Smart surveillance,{' '}
          <span style={{ color: 'var(--accent-primary)' }}>anywhere</span>
        </h1>

        {/* Description */}
        <p style={{
          color: 'var(--text-secondary)',
          fontSize: '1.1rem',
          maxWidth: '480px',
          lineHeight: '1.7',
          marginBottom: '40px',
          animation: 'fadeIn 0.6s ease 0.2s both'
        }}>
          Monitor your spaces from any device. Real-time camera feeds with
          AI-powered motion and human detection.
        </p>

        {/* CTAs */}
        <div style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
          justifyContent: 'center',
          animation: 'fadeIn 0.6s ease 0.3s both'
        }}>
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/signup')}>
            Create free account
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="5" y1="12" x2="19" y2="12"/>
              <polyline points="12 5 19 12 12 19"/>
            </svg>
          </button>
          <button className="btn btn-ghost btn-lg" onClick={() => navigate('/login')}>
            Sign in
          </button>
        </div>

        {/* Feature Pills */}
        <div style={{
          display: 'flex',
          gap: '12px',
          marginTop: '60px',
          flexWrap: 'wrap',
          justifyContent: 'center',
          animation: 'fadeIn 0.6s ease 0.4s both'
        }}>
          {[
            { icon: '📷', label: 'Multi-device' },
            { icon: '🤖', label: 'AI Detection' },
            { icon: '⚡', label: 'Real-time' },
            { icon: '🔒', label: 'Secure' }
          ].map(f => (
            <div key={f.label} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              fontSize: '0.85rem',
              color: 'var(--text-secondary)'
            }}>
              <span>{f.icon}</span>
              {f.label}
            </div>
          ))}
        </div>
      </main>

      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}
