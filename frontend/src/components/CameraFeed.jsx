/**
 * CameraFeed — Edge AI Detection + Bounding Boxes
 *
 * - Live video always smooth (no lag)
 * - Pixel diff runs locally every 500ms (motion detection)
 * - Bounding boxes fetched from Flask every 1.5s (person/motion boxes)
 * - Boxes drawn on transparent canvas overlay (CCTV style)
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import api from '../services/api';

// ─── Detection constants ───────────────────────────────────────────────────
const ANALYSIS_INTERVAL_MS = 500;
const PIXEL_DIFF_THRESHOLD  = 30;
const MOTION_PIXEL_RATIO    = 0.02;
const LINGER_SECONDS        = 4;
const BURST_WINDOW_MS       = 3000;
const BURST_COUNT           = 6;
const LARGE_AREA_RATIO      = 0.15;
const ALERT_COOLDOWN_MS     = 8000;
const BOX_INTERVAL_MS       = 1500;


export default function CameraFeed({ onStreamStart, onStreamStop }) {
  const videoRef          = useRef(null);
  const canvasRef         = useRef(null);
  const prevCanvasRef     = useRef(null);
  const overlayCanvasRef  = useRef(null);  // bounding box overlay
  const streamRef         = useRef(null);
  const intervalRef       = useRef(null);
  const boxIntervalRef    = useRef(null);
  const mediaRecorderRef  = useRef(null);
  const recordedChunksRef = useRef([]);

  // Detection refs
  const motionHistoryRef  = useRef([]);
  const lingerStartRef    = useRef(null);
  const lastMotionTimeRef = useRef(null);
  const lastAlertSentRef  = useRef(0);
  const aiEnabledRef      = useRef(true);

  const [status, setStatus]             = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [facingMode, setFacingMode]     = useState('user');
  const [aiEnabled, setAiEnabled]       = useState(true);
  const [recording, setRecording]       = useState(false);
  const [alertCount, setAlertCount]     = useState(0);
  const [detection, setDetection]       = useState(null);


  // ── Draw bounding boxes on overlay canvas ────────────────────────────────
  const drawBoxes = useCallback((boxes) => {
    const overlay = overlayCanvasRef.current;
    const video   = videoRef.current;
    if (!overlay || !video) return;

    overlay.width  = video.videoWidth  || 640;
    overlay.height = video.videoHeight || 480;
    const ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    const colorMap = {
      green:  { stroke: '#22c55e', fill: 'rgba(34,197,94,0.08)',  text: 'white' },
      red:    { stroke: '#ef4444', fill: 'rgba(239,68,68,0.08)',  text: 'white' },
      yellow: { stroke: '#fbbf24', fill: 'rgba(251,191,36,0.08)', text: 'white' },
    };

    boxes.forEach(box => {
      const colors = colorMap[box.color] || colorMap.green;
      const x = box.x * overlay.width;
      const y = box.y * overlay.height;
      const w = box.w * overlay.width;
      const h = box.h * overlay.height;

      // Box fill
      ctx.fillStyle = colors.fill;
      ctx.fillRect(x, y, w, h);

      // Box border
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth   = 2;
      ctx.strokeRect(x, y, w, h);

      // Label background
      const label  = `${box.label}  ${Math.round(box.confidence * 100)}%`;
      ctx.font     = 'bold 12px monospace';
      const textW  = ctx.measureText(label).width;
      ctx.fillStyle = colors.stroke;
      ctx.fillRect(x, y - 22, textW + 12, 22);

      // Label text
      ctx.fillStyle = colors.text;
      ctx.fillText(label, x + 6, y - 6);

      // ── CCTV corner accents ──────────────────────────────────────────
      const c = 14;
      ctx.lineWidth   = 3;
      ctx.strokeStyle = colors.stroke;

      // Top-left
      ctx.beginPath(); ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y); ctx.stroke();
      // Top-right
      ctx.beginPath(); ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c); ctx.stroke();
      // Bottom-left
      ctx.beginPath(); ctx.moveTo(x, y + h - c); ctx.lineTo(x, y + h); ctx.lineTo(x + c, y + h); ctx.stroke();
      // Bottom-right
      ctx.beginPath(); ctx.moveTo(x + w - c, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - c); ctx.stroke();
    });
  }, []);

  const clearBoxes = useCallback(() => {
    const overlay = overlayCanvasRef.current;
    if (overlay) overlay.getContext('2d')?.clearRect(0, 0, overlay.width, overlay.height);
  }, []);


  // ── Fetch bounding boxes from Flask every 1.5s ───────────────────────────
  const startBoxDetection = useCallback(() => {
    if (boxIntervalRef.current) clearInterval(boxIntervalRef.current);

    boxIntervalRef.current = setInterval(async () => {
      const video  = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || !streamRef.current) return;

      canvas.width  = 320;
      canvas.height = 240;
      canvas.getContext('2d').drawImage(video, 0, 0, 320, 240);
      const frame = canvas.toDataURL('image/jpeg', 0.4);

      try {
        const result = await api.post('/api/detect-boxes', { frame });
        if (result.data.success) {
          drawBoxes(result.data.boxes);
          if (result.data.alert) setAlertCount(c => c + 1);
        }
      } catch (e) {
        // silently skip if Flask is busy
      }
    }, BOX_INTERVAL_MS);
  }, [drawBoxes]);

  const stopBoxDetection = useCallback(() => {
    if (boxIntervalRef.current) {
      clearInterval(boxIntervalRef.current);
      boxIntervalRef.current = null;
    }
    clearBoxes();
  }, [clearBoxes]);


  // ── Local pixel diff motion detection ────────────────────────────────────
  const analyseFrame = useCallback(() => {
    const video    = videoRef.current;
    const canvas   = canvasRef.current;
    const prevCvs  = prevCanvasRef.current;
    if (!video || !canvas || !prevCvs) return;

    const W = 160, H = 120;
    canvas.width  = W; canvas.height = H;
    prevCvs.width = W; prevCvs.height = H;

    const ctx     = canvas.getContext('2d');
    const prevCtx = prevCvs.getContext('2d');

    ctx.drawImage(video, 0, 0, W, H);
    const currentData = ctx.getImageData(0, 0, W, H).data;
    const prevData    = prevCtx.getImageData(0, 0, W, H).data;

    let changedPixels = 0;
    for (let i = 0; i < currentData.length; i += 4) {
      if (
        Math.abs(currentData[i]   - prevData[i])   > PIXEL_DIFF_THRESHOLD ||
        Math.abs(currentData[i+1] - prevData[i+1]) > PIXEL_DIFF_THRESHOLD ||
        Math.abs(currentData[i+2] - prevData[i+2]) > PIXEL_DIFF_THRESHOLD
      ) changedPixels++;
    }

    prevCtx.drawImage(video, 0, 0, W, H);

    const motionRatio   = changedPixels / (W * H);
    const motionPresent = motionRatio > MOTION_PIXEL_RATIO;

    const now = Date.now();

    if (!motionPresent) {
      if (lastMotionTimeRef.current && (now - lastMotionTimeRef.current) > 2000) {
        lingerStartRef.current = null;
      }
      setDetection(d => d ? { ...d, motionPresent: false, alertType: null } : null);
      return;
    }

    lastMotionTimeRef.current = now;
    motionHistoryRef.current.push(now);
    motionHistoryRef.current = motionHistoryRef.current.filter(t => now - t <= BURST_WINDOW_MS);

    if (!lingerStartRef.current) lingerStartRef.current = now;

    const lingerDuration = (now - lingerStartRef.current) / 1000;
    const burstCount     = motionHistoryRef.current.length;
    const isLingering    = lingerDuration >= LINGER_SECONDS;
    const isBurst        = burstCount >= BURST_COUNT;
    const isLarge        = motionRatio > LARGE_AREA_RATIO;

    let alertType   = null;
    let alertReason = null;
    let confidence  = 0;

    if (isLingering) {
      alertType = 'motion'; alertReason = 'lingering';
      confidence = Math.min(lingerDuration / 10, 1.0);
    } else if (isBurst) {
      alertType = 'motion'; alertReason = 'sudden_movement';
      confidence = Math.min(burstCount / 10, 1.0);
    } else if (isLarge) {
      alertType = 'motion'; alertReason = 'large_movement';
      confidence = Math.min(motionRatio * 4, 1.0);
    }

    setDetection({
      motionPresent: true,
      alertType,
      alertReason,
      confidence:   Math.round(confidence * 100),
      motionRatio:  Math.round(motionRatio * 100)
    });

    if (alertType) setAlertCount(c => c + 1);

    // Send alert to Flask (fire and forget, with cooldown)
    if (alertType && (now - lastAlertSentRef.current) > ALERT_COOLDOWN_MS) {
      lastAlertSentRef.current = now;
      api.post('/api/detection-alert', {
        alert_type:  alertType,
        reason:      alertReason,
        confidence:  parseFloat(confidence.toFixed(2)),
        device_id:   'browser',
        timestamp:   now / 1000
      }).catch(() => {});
    }
  }, []);


  // ── Start/stop analysis ───────────────────────────────────────────────────
  const startAnalysis = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    const video   = videoRef.current;
    const prevCvs = prevCanvasRef.current;
    if (video && prevCvs) {
      prevCvs.width  = 160; prevCvs.height = 120;
      prevCvs.getContext('2d').drawImage(video, 0, 0, 160, 120);
    }
    intervalRef.current = setInterval(() => {
      if (aiEnabledRef.current) analyseFrame();
    }, ANALYSIS_INTERVAL_MS);
  }, [analyseFrame]);

  const stopAnalysis = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    motionHistoryRef.current  = [];
    lingerStartRef.current    = null;
    lastMotionTimeRef.current = null;
    setDetection(null);
  }, []);


  // ── Camera start ──────────────────────────────────────────────────────────
  const startCamera = async (facing = facingMode) => {
    setStatus('requesting');
    setErrorMessage('');
    try {
      streamRef.current?.getTracks().forEach(t => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setStatus('active');
          onStreamStart?.();
          setTimeout(() => {
            startAnalysis();      // local pixel diff
            startBoxDetection();  // Flask bounding boxes
          }, 800);
        };
      }
    } catch (err) {
      setStatus('error');
      if      (err.name === 'NotAllowedError')  setErrorMessage('Camera permission denied.');
      else if (err.name === 'NotFoundError')    setErrorMessage('No camera found on this device.');
      else if (err.name === 'NotReadableError') setErrorMessage('Camera already in use by another app.');
      else                                       setErrorMessage('Unable to access camera.');
    }
  };

  // ── Camera stop ───────────────────────────────────────────────────────────
  const stopCamera = () => {
    stopAnalysis();
    stopBoxDetection();
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus('idle');
    setDetection(null);
    setAlertCount(0);
    onStreamStop?.();
  };

  // ── Toggle AI ─────────────────────────────────────────────────────────────
  const toggleAI = () => {
    const next = !aiEnabledRef.current;
    aiEnabledRef.current = next;
    setAiEnabled(next);
    if (!next) {
      setDetection(null);
      clearBoxes();
      motionHistoryRef.current = [];
      lingerStartRef.current   = null;
    }
  };

  const handleReset = () => {
    motionHistoryRef.current  = [];
    lingerStartRef.current    = null;
    lastMotionTimeRef.current = null;
    setDetection(null);
    clearBoxes();
  };

  const toggleFacing = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (status === 'active') startCamera(next);
  };

  // ── Recording ─────────────────────────────────────────────────────────────
  const startRecording = () => {
    if (!streamRef.current) return;
    recordedChunksRef.current = [];
    const mr = new MediaRecorder(streamRef.current);
    mediaRecorderRef.current  = mr;
    mr.ondataavailable = e => { if (e.data.size > 0) recordedChunksRef.current.push(e.data); };
    mr.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url; a.download = `recording-${Date.now()}.webm`; a.click();
      URL.revokeObjectURL(url);
    };
    mr.start();
    setRecording(true);
  };

  const stopRecording = () => { mediaRecorderRef.current?.stop(); setRecording(false); };

  // ── Cleanup ───────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      stopAnalysis();
      stopBoxDetection();
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);


  // ── Alert display helpers ─────────────────────────────────────────────────
  const reasonLabels = {
    lingering:       '🚨 Lingering in Frame',
    sudden_movement: '⚡ Sudden Movement',
    large_movement:  '⚠️  Large Movement',
  };

  const alertColor =
    detection?.alertReason === 'lingering'       ? '#ef4444' :
    detection?.alertReason === 'sudden_movement' ? '#f59e0b' :
    detection?.alertType                         ? '#f59e0b' : '#22c55e';

  const statusLabel =
    !aiEnabled               ? '🤖 AI Disabled' :
    detection?.alertType     ? (reasonLabels[detection.alertReason] || '🚨 Alert') :
    detection?.motionPresent ? '👁  Normal Motion' :
    status === 'active'      ? '✅ All Clear' : '';


  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: `1px solid ${detection?.alertType ? alertColor + '66' : 'var(--border)'}`,
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      transition: 'border-color 0.4s ease'
    }}>

      {/* Hidden canvases */}
      <canvas ref={canvasRef}     style={{ display: 'none' }} />
      <canvas ref={prevCanvasRef} style={{ display: 'none' }} />

      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between',
        padding: '13px 18px',
        borderBottom: '1px solid var(--border)',
        flexWrap: 'wrap', gap: '8px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: '600', fontSize: '0.95rem' }}>
            Live Feed
          </span>
          {status === 'active' && (
            <span className="status-badge status-active" style={{ fontSize: '0.68rem' }}>LIVE</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {status === 'active' && (
            <>
              <button onClick={toggleAI} className="btn btn-sm" style={{
                background: aiEnabled ? 'rgba(167,139,250,0.15)' : 'var(--bg-secondary)',
                color:      aiEnabled ? '#a78bfa' : 'var(--text-muted)',
                border:     `1px solid ${aiEnabled ? 'rgba(167,139,250,0.4)' : 'var(--border)'}`,
                fontSize: '0.75rem'
              }}>
                🤖 AI {aiEnabled ? 'ON' : 'OFF'}
              </button>

              <button onClick={handleReset}   className="btn btn-ghost btn-sm">↺ Reset</button>
              <button onClick={toggleFacing}  className="btn btn-ghost btn-sm">⟳ Flip</button>

              <button
                onClick={recording ? stopRecording : startRecording}
                className={`btn btn-sm ${recording ? 'btn-danger' : 'btn-ghost'}`}
              >
                {recording ? '⏹ Stop Rec' : '⏺ Record'}
              </button>
            </>
          )}

          <button
            onClick={status === 'active' ? stopCamera : () => startCamera()}
            className={`btn btn-sm ${status === 'active' ? 'btn-danger' : 'btn-primary'}`}
            disabled={status === 'requesting'}
          >
            {status === 'requesting' ? 'Connecting...'
              : status === 'active'  ? '⏹ Stop'
              : '▶ Start Camera'}
          </button>
        </div>
      </div>

      {/* ── Video area ───────────────────────────────────────────────────── */}
      <div style={{ position: 'relative', aspectRatio: '16/9', background: '#000', overflow: 'hidden' }}>

        {/* Live video — always smooth */}
        <video
          ref={videoRef}
          autoPlay playsInline muted
          style={{
            width: '100%', height: '100%', objectFit: 'cover',
            display: status === 'active' ? 'block' : 'none',
            transform: facingMode === 'user' ? 'scaleX(-1)' : 'none'
          }}
        />

        {/* Bounding box overlay — transparent canvas on top of video */}
        {status === 'active' && (
          <canvas
            ref={overlayCanvasRef}
            style={{
              position: 'absolute', top: 0, left: 0,
              width: '100%', height: '100%',
              pointerEvents: 'none',
              transform: facingMode === 'user' ? 'scaleX(-1)' : 'none'
            }}
          />
        )}

        {/* Alert banner at top of video */}
        {status === 'active' && detection?.alertType && (
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0,
            padding: '10px 14px',
            background: `linear-gradient(to bottom, ${alertColor}cc, transparent)`,
            display: 'flex', alignItems: 'center', gap: '8px',
            animation: 'fadeIn 0.3s ease'
          }}>
            <span style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: 'white', animation: 'pulse 1s infinite', flexShrink: 0
            }}/>
            <span style={{ color: 'white', fontWeight: '600', fontSize: '0.82rem', letterSpacing: '0.03em' }}>
              {reasonLabels[detection.alertReason] || 'ALERT'}
            </span>
            {detection.confidence > 0 && (
              <span style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.8)', fontSize: '0.72rem' }}>
                {detection.confidence}% confidence
              </span>
            )}
          </div>
        )}

        {/* Normal motion indicator */}
        {status === 'active' && detection?.motionPresent && !detection?.alertType && (
          <div style={{
            position: 'absolute', bottom: '12px', left: '12px',
            background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)',
            borderRadius: '6px', padding: '4px 10px',
            fontSize: '0.72rem', color: '#94a3b8',
            display: 'flex', alignItems: 'center', gap: '5px'
          }}>
            <span style={{ color: '#fbbf24' }}>●</span>
            Motion {detection.motionRatio}%
          </div>
        )}

        {/* REC badge */}
        {recording && (
          <div style={{
            position: 'absolute', top: '12px', left: '12px',
            background: 'rgba(239,68,68,0.85)', borderRadius: '6px',
            padding: '3px 10px', fontSize: '0.72rem', color: 'white',
            display: 'flex', alignItems: 'center', gap: '5px'
          }}>
            <span style={{ animation: 'pulse 1s infinite' }}>●</span> REC
          </div>
        )}

        {/* Alert count badge */}
        {alertCount > 0 && status === 'active' && (
          <div style={{
            position: 'absolute', top: '12px', right: '12px',
            background: 'rgba(239,68,68,0.8)', borderRadius: '6px',
            padding: '3px 10px', fontSize: '0.72rem', color: 'white'
          }}>
            {alertCount} alert{alertCount !== 1 ? 's' : ''}
          </div>
        )}

        {/* Idle state */}
        {status === 'idle' && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '14px'
          }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '50%',
              background: 'var(--bg-secondary)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)'
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M23 7l-7 5 7 5V7z"/>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
              </svg>
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '4px' }}>Camera is off</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>Click Start Camera to begin AI monitoring</p>
            </div>
          </div>
        )}

        {/* Requesting */}
        {status === 'requesting' && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: '12px'
          }}>
            <div style={{
              width: '40px', height: '40px',
              border: '2px solid var(--border)', borderTopColor: 'var(--accent-primary)',
              borderRadius: '50%', animation: 'spin 0.8s linear infinite'
            }}/>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Requesting camera access...</p>
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            gap: '12px', padding: '24px', textAlign: 'center'
          }}>
            <div style={{
              width: '52px', height: '52px', borderRadius: '50%',
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f87171'
            }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
            <p style={{ color: '#f87171', fontWeight: '500' }}>Camera Error</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', maxWidth: '280px' }}>{errorMessage}</p>
            <button onClick={() => startCamera()} className="btn btn-ghost btn-sm">Try Again</button>
          </div>
        )}
      </div>

      {/* ── Status bar ───────────────────────────────────────────────────── */}
      {status === 'active' && (
        <div style={{
          padding: '10px 18px',
          borderTop: '1px solid var(--border)',
          background: detection?.alertType ? `${alertColor}11` : 'var(--bg-secondary)',
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between',
          transition: 'background 0.4s ease',
          flexWrap: 'wrap', gap: '8px'
        }}>
          <span style={{
            fontSize: '0.83rem', fontWeight: '600',
            color: detection?.alertType ? alertColor : '#22c55e'
          }}>
            {statusLabel}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            {alertCount > 0 ? `${alertCount} alerts · ` : ''}Boxes every 1.5s · Motion every 500ms
          </span>
        </div>
      )}

      <style>{`
        @keyframes spin   { to { transform: rotate(360deg); } }
        @keyframes pulse  { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
      `}</style>
    </div>
  );
}