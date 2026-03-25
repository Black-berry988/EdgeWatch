/**
 * DeviceList Component
 * Shows registered camera devices and allows adding/removing them
 */

import { useState, useEffect } from 'react';
import { getDevices, registerDevice, deleteDevice } from '../services/api';

export default function DeviceList() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const fetchDevices = async () => {
    try {
      const data = await getDevices();
      if (data.success) setDevices(data.devices);
    } catch (err) {
      console.error('Failed to load devices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDevices(); }, []);

  const handleAddDevice = async (e) => {
    e.preventDefault();
    if (!newDeviceName.trim()) return;

    setAdding(true);
    setError('');
    try {
      const data = await registerDevice(newDeviceName.trim(), 'webcam');
      if (data.success) {
        setDevices(prev => [...prev, data.device]);
        setNewDeviceName('');
        setShowAddForm(false);
      }
    } catch (err) {
      setError('Failed to register device. Try again.');
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (deviceId) => {
    try {
      await deleteDevice(deviceId);
      setDevices(prev => prev.filter(d => d.id !== deviceId));
    } catch (err) {
      console.error('Failed to remove device:', err);
    }
  };

  const formatLastActive = (timestamp) => {
    if (!timestamp) return 'Never';
    const date = new Date(timestamp * 1000);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 20px',
        borderBottom: '1px solid var(--border)'
      }}>
        <div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: '600', fontSize: '0.95rem' }}>
            Registered Devices
          </h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            {devices.length} device{devices.length !== 1 ? 's' : ''} linked
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(v => !v)}
          className="btn btn-primary btn-sm"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Device
        </button>
      </div>

      {/* Add Device Form */}
      {showAddForm && (
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-secondary)',
          animation: 'fadeIn 0.2s ease'
        }}>
          <form onSubmit={handleAddDevice} style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              value={newDeviceName}
              onChange={e => setNewDeviceName(e.target.value)}
              placeholder="e.g. Front Door Camera"
              className="form-input"
              style={{ flex: 1 }}
              autoFocus
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={adding}>
              {adding ? 'Adding...' : 'Register'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => { setShowAddForm(false); setNewDeviceName(''); }}>
              Cancel
            </button>
          </form>
          {error && <p className="form-error mt-2">{error}</p>}
        </div>
      )}

      {/* Device List */}
      <div style={{ padding: devices.length === 0 ? '32px 20px' : '8px 0' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '32px' }}>
            <div style={{
              width: '24px', height: '24px',
              border: '2px solid var(--border)',
              borderTopColor: 'var(--accent-primary)',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite'
            }}/>
          </div>
        ) : devices.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.5" style={{ margin: '0 auto 12px', display: 'block', opacity: 0.4 }}>
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
              <line x1="8" y1="21" x2="16" y2="21"/>
              <line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
            <p style={{ fontSize: '0.85rem' }}>No devices registered</p>
            <p style={{ fontSize: '0.75rem', marginTop: '4px' }}>Add a device to start monitoring</p>
          </div>
        ) : (
          devices.map((device, i) => (
            <div
              key={device.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '12px 20px',
                borderBottom: i < devices.length - 1 ? '1px solid var(--border)' : 'none',
                gap: '12px',
                animation: 'fadeIn 0.3s ease',
                animationDelay: `${i * 50}ms`,
                animationFillMode: 'both'
              }}
            >
              {/* Device Icon */}
              <div style={{
                width: '36px', height: '36px',
                borderRadius: '8px',
                background: 'var(--accent-subtle)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="var(--accent-secondary)" strokeWidth="2">
                  <path d="M23 7l-7 5 7 5V7z"/>
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
                </svg>
              </div>

              {/* Device Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontWeight: '500', fontSize: '0.9rem',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {device.name}
                </p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Last active: {formatLastActive(device.last_active)}
                </p>
              </div>

              {/* Status + Delete */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <span className={`status-badge ${device.status === 'active' ? 'status-active' : 'status-inactive'}`}
                  style={{ fontSize: '0.7rem' }}>
                  {device.status || 'active'}
                </span>
                <button
                  onClick={() => handleDelete(device.id)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--text-muted)', padding: '4px',
                    borderRadius: '4px', transition: 'color 0.2s',
                    display: 'flex', alignItems: 'center'
                  }}
                  onMouseEnter={e => e.target.style.color = '#f87171'}
                  onMouseLeave={e => e.target.style.color = 'var(--text-muted)'}
                  title="Remove device"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                    <path d="M10 11v6M14 11v6"/>
                  </svg>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } } @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}
