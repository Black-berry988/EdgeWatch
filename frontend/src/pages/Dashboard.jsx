/**
 * Dashboard Page
 * Main authenticated view — live camera feed + device list + stats
 */
import { useState, useEffect } from 'react';
import { getAlerts } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { verifyToken } from '../services/api';
import Navbar from '../components/Navbar';
import CameraFeed from '../components/CameraFeed';
import DeviceList from '../components/DeviceList';
function AlertPanel() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    const fetch = async () => {
      try {
        const data = await getAlerts();
        if (data.success) setAlerts(data.alerts);
      } catch (e) {}
    };
    fetch();
    // Refresh every 5 seconds
    const interval = setInterval(fetch, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (ts) => new Date(ts * 1000).toLocaleTimeString();

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden'
    }}>
      <div style={{
        padding: '14px 18px',
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between'
      }}>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: '600', fontSize: '0.9rem' }}>
          Detection Alerts
        </span>
        {alerts.length > 0 && (
          <span style={{
            background: 'rgba(239,68,68,0.15)', color: '#f87171',
            borderRadius: '999px', padding: '2px 10px', fontSize: '0.72rem'
          }}>
            {alerts.length} recent
          </span>
        )}
      </div>

      <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
        {alerts.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
            No alerts yet. Start camera to begin monitoring.
          </div>
        ) : (
          alerts.map((alert, i) => (
            <div key={alert.id} style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '10px 18px',
              borderBottom: i < alerts.length - 1 ? '1px solid var(--border)' : 'none'
            }}>
              <span style={{ fontSize: '1.1rem' }}>
                {alert.alert_type === 'human' ? '🚨' : '⚡'}
              </span>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: '0.82rem', fontWeight: '500', textTransform: 'capitalize' }}>
                  {alert.alert_type} detected
                </p>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {formatTime(alert.timestamp)} · {Math.round(alert.confidence * 100)}% confidence
                </p>
              </div>
              <span style={{
                fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px',
                background: alert.alert_type === 'human' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                color: alert.alert_type === 'human' ? '#f87171' : '#fbbf24'
              }}>
                {alert.alert_type}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [uptime, setUptime] = useState(0);

  // Verify auth on mount
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('auth_token');
      if (!token) { navigate('/login'); return; }

      try {
        const data = await verifyToken();
        if (data.success) {
          setUser(data.user);
        } else {
          navigate('/login');
        }
      } catch {
        // Fall back to locally stored user if API unreachable
        const stored = localStorage.getItem('user');
        if (stored) setUser(JSON.parse(stored));
        else navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, [navigate]);

  // Uptime counter when camera is active
  useEffect(() => {
    let interval;
    if (cameraActive) {
      setUptime(0);
      interval = setInterval(() => setUptime(s => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [cameraActive]);

  const formatUptime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h > 0 ? h + 'h ' : ''}${m > 0 ? m + 'm ' : ''}${s}s`;
  };

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center',
        justifyContent: 'center', background: 'var(--bg-primary)'
      }}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px'
        }}>
          <div style={{
            width: '36px', height: '36px',
            border: '2px solid var(--border)',
            borderTopColor: 'var(--accent-primary)',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite'
          }}/>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading dashboard...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <Navbar user={user} />

      <main style={{ maxWidth: '1300px', margin: '0 auto', padding: '28px 24px' }}>
        {/* Page Header */}
        <div style={{ marginBottom: '28px', animation: 'fadeIn 0.4s ease' }}>
          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontWeight: '700',
            fontSize: '1.6rem',
            letterSpacing: '-0.03em',
            marginBottom: '4px'
          }}>
            Surveillance Dashboard
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Welcome back, {user?.name?.split(' ')[0] || 'User'}
          </p>
        </div>

        {/* Stats Row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '14px',
          marginBottom: '24px',
          animation: 'fadeIn 0.4s ease 0.1s both'
        }}>
          {[
            {
              label: 'Camera Status',
              value: cameraActive ? 'Active' : 'Offline',
              icon: (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                </svg>
              ),
              accent: cameraActive ? '#22c55e' : 'var(--text-muted)',
              bg: cameraActive ? 'rgba(34,197,94,0.08)' : 'var(--bg-secondary)'
            },
            {
              label: 'Session Uptime',
              value: cameraActive ? formatUptime(uptime) : '—',
              icon: (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
              ),
              accent: 'var(--accent-primary)',
              bg: 'var(--bg-secondary)'
            },
            {
              label: 'AI Detection',
              value: 'Ready',
              icon: (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
              ),
              accent: '#a78bfa',
              bg: 'rgba(167,139,250,0.08)'
            },
            {
              label: 'Account',
              value: user?.email?.split('@')[0] || '—',
              icon: (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
              ),
              accent: 'var(--accent-secondary)',
              bg: 'var(--bg-secondary)'
            }
          ].map((stat, i) => (
            <div key={i} style={{
              background: stat.bg,
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              transition: 'border-color 0.2s'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {stat.label}
                </span>
                <span style={{ color: stat.accent }}>{stat.icon}</span>
              </div>
              <span style={{ fontSize: '1.1rem', fontWeight: '600', color: stat.accent, fontFamily: 'var(--font-display)' }}>
                {stat.value}
              </span>
            </div>
          ))}
        </div>

        {/* Main Grid — Camera Feed + Device List */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 380px',
          gap: '20px',
          alignItems: 'start',
          animation: 'fadeIn 0.4s ease 0.2s both'
        }}>
          {/* Camera Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <CameraFeed
              onStreamStart={() => setCameraActive(true)}
              onStreamStop={() => setCameraActive(false)}
            />

            {/* AI Detection Info Panel */}
            <div style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-lg)',
              padding: '18px 20px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: '600', fontSize: '0.9rem' }}>
                  Edge AI Detection
                </span>
                <span style={{
                  background: 'rgba(167,139,250,0.12)',
                  color: '#a78bfa',
                  border: '1px solid rgba(167,139,250,0.25)',
                  borderRadius: '999px',
                  padding: '2px 10px',
                  fontSize: '0.7rem',
                  fontWeight: '500'
                }}>
                  COMING SOON
                </span>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.6' }}>
                OpenCV-powered motion and human detection will run locally on your camera device
                and send real-time alerts to this dashboard.
              </p>
              <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                {['Motion Detection', 'Human Detection', 'Alert Snapshots', 'Activity Log'].map(tag => (
                  <span key={tag} style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    padding: '3px 10px',
                    fontSize: '0.75rem',
                    color: 'var(--text-secondary)'
                  }}>{tag}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <DeviceList />
            <AlertPanel /> 

            {/* Quick Help Card */}
            <div style={{
              background: 'var(--accent-subtle)',
              border: '1px solid rgba(59,130,246,0.2)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px 18px'
            }}>
              <p style={{ fontWeight: '600', fontSize: '0.85rem', color: 'var(--accent-secondary)', marginBottom: '8px' }}>
                💡 Multi-device Access
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                Log in with the same account on any device to view your camera feeds and receive alerts everywhere.
              </p>
            </div>
          </div>
        </div>
      </main>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 900px) {
          main > div:last-child > div:last-child {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
