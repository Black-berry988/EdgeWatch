"""
Edge AI Detection Route
Receives frames from React as base64,
runs smart OpenCV motion + human detection,
returns annotated frame + alert data.
"""

from flask import Blueprint, request, jsonify
from routes.auth import verify_token
import cv2
import numpy as np
import base64
import uuid
import time

detection_bp = Blueprint('detection', __name__)

# ─── HOG Human Detector — loaded once at startup ─────────────────────────────
hog = cv2.HOGDescriptor()
hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())

# ─── Per-user session state ───────────────────────────────────────────────────
bg_subtractors  = {}
motion_history  = {}
lingering_tracker = {}
frame_counter   = {}

# ─── Alert history ────────────────────────────────────────────────────────────
alert_history = []

# ─── Constants ────────────────────────────────────────────────────────────────
MOTION_THRESHOLD = 2000
LINGER_SECONDS   = 4
BURST_FRAMES     = 6
HISTORY_WINDOW   = 10


def get_current_user(req):
    auth_header = req.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None
    return verify_token(auth_header.split(' ')[1])


def decode_frame(base64_string: str):
    try:
        if ',' in base64_string:
            base64_string = base64_string.split(',')[1]
        img_bytes = base64.b64decode(base64_string)
        np_arr = np.frombuffer(img_bytes, np.uint8)
        return cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    except Exception as e:
        print(f"[decode_frame] error: {e}")
        return None


def detect_motion(frame, user_id: str):
    now = time.time()

    if user_id not in bg_subtractors:
        bg_subtractors[user_id] = cv2.createBackgroundSubtractorMOG2(
            history=500, varThreshold=25, detectShadows=False
        )
    if user_id not in motion_history:
        motion_history[user_id] = []
    if user_id not in lingering_tracker:
        lingering_tracker[user_id] = None

    fg_mask = bg_subtractors[user_id].apply(frame)
    kernel  = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_mask = cv2.morphologyEx(fg_mask, cv2.MORPH_OPEN, kernel)
    fg_mask = cv2.dilate(fg_mask, kernel, iterations=2)

    contours, _ = cv2.findContours(
        fg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
    )

    significant   = [c for c in contours if cv2.contourArea(c) > MOTION_THRESHOLD]
    motion_area   = sum(cv2.contourArea(c) for c in significant)
    motion_present = motion_area > MOTION_THRESHOLD

    history = motion_history[user_id]
    if motion_present:
        history.append(now)
    history[:] = [t for t in history if now - t <= HISTORY_WINDOW]

    tracker = lingering_tracker[user_id]
    if motion_present:
        if tracker is None:
            lingering_tracker[user_id] = {'start': now, 'last_seen': now}
        else:
            lingering_tracker[user_id]['last_seen'] = now
    else:
        if tracker and (now - tracker['last_seen']) > 2:
            lingering_tracker[user_id] = None

    tracker        = lingering_tracker[user_id]
    linger_dur     = (now - tracker['start']) if tracker else 0
    is_lingering   = linger_dur >= LINGER_SECONDS

    recent_burst = len([t for t in history if now - t <= 3])
    is_burst     = recent_burst >= BURST_FRAMES

    frame_area = frame.shape[0] * frame.shape[1]
    area_ratio = motion_area / frame_area if frame_area > 0 else 0
    is_large   = area_ratio > 0.15

    is_unusual = False
    reason     = None
    confidence = 0.0

    if is_lingering:
        is_unusual = True
        reason     = 'lingering'
        confidence = min(round(linger_dur / 10, 2), 1.0)
    elif is_burst:
        is_unusual = True
        reason     = 'sudden_movement'
        confidence = min(round(recent_burst / 10, 2), 1.0)
    elif is_large:
        is_unusual = True
        reason     = 'large_movement'
        confidence = min(round(area_ratio * 4, 2), 1.0)

    return is_unusual, reason, confidence, significant, motion_present


def detect_humans(frame):
    small = cv2.resize(frame, (320, 240))
    boxes, weights = hog.detectMultiScale(
        small, winStride=(8, 8), padding=(4, 4), scale=1.05
    )

    if len(boxes) == 0:
        return False, 0.0, []

    max_conf   = float(np.max(weights))
    scale_x    = frame.shape[1] / 320
    scale_y    = frame.shape[0] / 240

    scaled = [(int(x*scale_x), int(y*scale_y),
               int(w*scale_x), int(h*scale_y)) for (x,y,w,h) in boxes]

    return max_conf > 0.4, round(min(max_conf, 1.0), 2), scaled


# ─── ROUTES ─────────────────────────────────────────────────────────────

@detection_bp.route('/reset-detector', methods=['POST'])
def reset_detector():
    user = get_current_user(request)
    if not user:
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    uid = user['user_id']
    bg_subtractors.pop(uid, None)
    motion_history.pop(uid, None)
    lingering_tracker.pop(uid, None)
    frame_counter.pop(uid, None)

    return jsonify({'success': True, 'message': 'Detector reset'}), 200


# ✅ FIXED: Properly OUTSIDE function
@detection_bp.route('/detect-boxes', methods=['POST'])
def detect_boxes():
    user = get_current_user(request)
    if not user:
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    data = request.get_json()
    if not data or 'frame' not in data:
        return jsonify({'success': False, 'message': 'No frame'}), 400

    frame = decode_frame(data['frame'])
    if frame is None:
        return jsonify({'success': False, 'message': 'Invalid frame'}), 400

    user_id = user['user_id']
    boxes   = []

    small = cv2.resize(frame, (320, 240))
    found, weights = hog.detectMultiScale(
        small, winStride=(8,8), padding=(4,4), scale=1.05
    )

    if len(found) > 0:
        scale_x = frame.shape[1] / 320
        scale_y = frame.shape[0] / 240

        for i, (x, y, w, h) in enumerate(found):
            conf = float(weights[i]) if i < len(weights) else 0.5
            if conf > 0.3:
                boxes.append({
                    'x': round((x * scale_x) / frame.shape[1], 4),
                    'y': round((y * scale_y) / frame.shape[0], 4),
                    'w': round((w * scale_x) / frame.shape[1], 4),
                    'h': round((h * scale_y) / frame.shape[0], 4),
                    'label': 'PERSON',
                    'confidence': round(min(conf, 1.0), 2),
                    'color': 'green'
                })

    is_unusual, reason, conf, contours, motion_present = \
        detect_motion(frame, user_id)

    if motion_present and contours:
        for contour in contours[:3]:
            mx, my, mw, mh = cv2.boundingRect(contour)
            boxes.append({
                'x': round(mx / frame.shape[1], 4),
                'y': round(my / frame.shape[0], 4),
                'w': round(mw / frame.shape[1], 4),
                'h': round(mh / frame.shape[0], 4),
                'label': reason.upper() if (is_unusual and reason) else 'MOTION',
                'confidence': round(conf, 2),
                'color': 'red' if is_unusual else 'yellow'
            })

    return jsonify({
        'success': True,
        'boxes': boxes,
        'alert': is_unusual or any(b['label'] == 'PERSON' for b in boxes),
        'motion_present': motion_present
    }), 200