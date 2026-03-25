/**
 * API Service
 * Centralized communication layer between React and Flask backend.
 * All requests go through here — easy to swap base URL or add interceptors.
 */

import axios from 'axios';

// Flask runs on port 5000; Vite proxy handles /api/* in development
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000
});

// Attach token to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global response error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid — clear storage, redirect to login
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);


// ─── Auth ─────────────────────────────────────────────────────────────────────

/**
 * Sign up a new user
 * POST /api/signup
 */
export const signup = async (name, email, password) => {
  const response = await api.post('/api/signup', { name, email, password });
  return response.data;
};

/**
 * Log in an existing user
 * POST /api/login
 * 
 * Flow: React form → api.login() → Flask /api/login → verify credentials
 *       → return token → stored in localStorage → used in all future requests
 */
export const login = async (email, password) => {
  const response = await api.post('/api/login', { email, password });
  return response.data;
};

/**
 * Verify current token is valid
 * GET /api/verify
 */
export const verifyToken = async () => {
  const response = await api.get('/api/verify');
  return response.data;
};

/**
 * Log out and invalidate token
 * POST /api/logout
 */
export const logout = async () => {
  try {
    await api.post('/api/logout');
  } catch (e) {
    // Always clear local storage even if request fails
  }
  localStorage.removeItem('auth_token');
  localStorage.removeItem('user');
};


// ─── Devices ──────────────────────────────────────────────────────────────────

/**
 * Get all devices registered to the current user
 * GET /api/devices
 */
export const getDevices = async () => {
  const response = await api.get('/api/devices');
  return response.data;
};

/**
 * Register current device as a camera source
 * POST /api/register-device
 */
export const registerDevice = async (name, type = 'webcam') => {
  const response = await api.post('/api/register-device', { name, type });
  return response.data;
};

/**
 * Remove a registered device
 * DELETE /api/devices/:id
 */
export const deleteDevice = async (deviceId) => {
  const response = await api.delete(`/api/devices/${deviceId}`);
  return response.data;
};

/**
 * Send heartbeat to keep device marked as active
 * POST /api/devices/:id/heartbeat
 */
export const deviceHeartbeat = async (deviceId) => {
  const response = await api.post(`/api/devices/${deviceId}/heartbeat`);
  return response.data;
};

export default api;
// ─── Detection ────────────────────────────────────────────────────────────────

/**
 * Send a camera frame to Flask for AI analysis
 * POST /api/analyze-frame
 */
export const analyzeFrame = async (frameBase64, deviceId = 'browser') => {
  const response = await api.post('/api/analyze-frame', {
    frame: frameBase64,
    device_id: deviceId
  });
  return response.data;
};

/**
 * Get recent detection alerts
 * GET /api/alerts
 */
export const getAlerts = async () => {
  const response = await api.get('/api/alerts');
  return response.data;
};

/**
 * Reset the background subtractor baseline
 * POST /api/reset-detector
 */
export const resetDetector = async () => {
  const response = await api.post('/api/reset-detector');
  return response.data;
};
/**
 * Send frame to Flask, get back only bounding box coordinates
 * POST /api/detect-boxes
 */
export const detectBoxes = async (frameBase64) => {
  const response = await api.post('/api/detect-boxes', { frame: frameBase64 });
  return response.data;
};