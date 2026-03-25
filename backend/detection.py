"""
Edge AI Detection Script
Run this on the device that has the camera attached.
Performs local motion and human detection using OpenCV.
Sends alerts to Flask backend when triggered.

USAGE:
    python detection.py --device-id YOUR_DEVICE_ID --token YOUR_AUTH_TOKEN

REQUIREMENTS:
    pip install opencv-python numpy requests
"""

import cv2
import numpy as np
import requests
import time
import base64
import argparse
from datetime import datetime

# ─── Configuration ────────────────────────────────────────────────────────────
API_BASE_URL = "http://localhost:5000/api"
ALERT_COOLDOWN = 10  # seconds between alerts to avoid spam
MOTION_THRESHOLD = 5000  # pixel area threshold for motion detection
CONFIDENCE_THRESHOLD = 0.5  # minimum confidence for human detection


def encode_frame(frame) -> str:
    """Encode a frame as base64 JPEG string"""
    _, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
    return base64.b64encode(buffer).decode('utf-8')


def send_alert(token: str, device_id: str, alert_type: str, confidence: float, frame=None):
    """Send detection alert to Flask backend"""
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    payload = {
        "device_id": device_id,
        "alert_type": alert_type,
        "confidence": round(confidence, 3),
        "timestamp": time.time()
    }
    if frame is not None:
        payload["frame_data"] = encode_frame(frame)

    try:
        response = requests.post(
            f"{API_BASE_URL}/detection-alert",
            json=payload,
            headers=headers,
            timeout=5
        )
        if response.status_code == 201:
            print(f"✅ Alert sent: {alert_type} (confidence: {confidence:.2f})")
        else:
            print(f"⚠️  Alert failed: {response.status_code}")
    except requests.exceptions.RequestException as e:
        print(f"❌ Network error: {e}")


def run_detection(token: str, device_id: str, camera_index: int = 0):
    """
    Main detection loop
    - Opens camera
    - Detects motion using frame differencing
    - Detects humans using HOG descriptor
    - Sends alerts to backend
    """
    cap = cv2.VideoCapture(camera_index)
    if not cap.isOpened():
        print("❌ Cannot open camera")
        return

    # HOG Human Detector
    hog = cv2.HOGDescriptor()
    hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())

    # Background subtractor for motion detection
    bg_subtractor = cv2.createBackgroundSubtractorMOG2(
        history=500, varThreshold=25, detectShadows=False
    )

    last_alert_time = 0
    print(f"🎥 Camera started. Monitoring for activity...")
    print(f"   Device ID: {device_id}")
    print(f"   Press 'q' to quit")

    while True:
        ret, frame = cap.read()
        if not ret:
            print("⚠️  Failed to read frame")
            break

        current_time = time.time()
        alert_triggered = False
        alert_type = None
        confidence = 0.0

        # ── Motion Detection ──────────────────────────────────────────────
        fg_mask = bg_subtractor.apply(frame)
        contours, _ = cv2.findContours(fg_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        motion_area = sum(cv2.contourArea(c) for c in contours)

        if motion_area > MOTION_THRESHOLD:
            alert_triggered = True
            alert_type = "motion"
            confidence = min(motion_area / 50000, 1.0)
            # Draw motion contours
            cv2.drawContours(frame, contours, -1, (0, 255, 255), 2)

        # ── Human Detection ───────────────────────────────────────────────
        # Runs on every 5th frame for performance
        frame_number = int(time.time() * 10) % 5
        if frame_number == 0:
            small_frame = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
            boxes, weights = hog.detectMultiScale(
                small_frame, winStride=(8, 8), padding=(4, 4), scale=1.05
            )

            if len(boxes) > 0:
                max_confidence = float(np.max(weights))
                if max_confidence > CONFIDENCE_THRESHOLD:
                    alert_triggered = True
                    alert_type = "human"
                    confidence = max_confidence
                    # Draw bounding boxes (scaled back up)
                    for (x, y, w, h) in boxes:
                        cv2.rectangle(frame, (x*2, y*2), ((x+w)*2, (y+h)*2), (0, 255, 0), 2)

        # ── Send Alert ────────────────────────────────────────────────────
        if alert_triggered and (current_time - last_alert_time) > ALERT_COOLDOWN:
            send_alert(token, device_id, alert_type, confidence, frame)
            last_alert_time = current_time

        # ── Display Overlay ───────────────────────────────────────────────
        status_color = (0, 255, 0) if not alert_triggered else (0, 0, 255)
        status_text = f"STATUS: {'ALERT - ' + alert_type.upper() if alert_triggered else 'MONITORING'}"
        cv2.putText(frame, status_text, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, status_color, 2)
        cv2.putText(frame, f"Motion Area: {int(motion_area)}", (10, 60),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
        cv2.putText(frame, datetime.now().strftime("%Y-%m-%d %H:%M:%S"), (10, frame.shape[0]-10),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)

        cv2.imshow("Edge AI Surveillance", frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()
    print("📷 Camera stopped.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Edge AI Detection')
    parser.add_argument('--device-id', required=True, help='Registered device ID')
    parser.add_argument('--token', required=True, help='Auth token from login')
    parser.add_argument('--camera', type=int, default=0, help='Camera index (default: 0)')
    args = parser.parse_args()

    run_detection(args.token, args.device_id, args.camera)
