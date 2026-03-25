# EdgeWatch — Edge AI Smart Surveillance System

A university-level full-stack surveillance project using **React + Flask + OpenCV**.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER'S BROWSER                           │
│                                                                 │
│  React (Vite)  :5173                                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ Landing  │  │  Login   │  │  Signup  │  │  Dashboard   │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────┘  │
│                                                    │            │
│                                         ┌──────────┴────────┐  │
│                                         │   CameraFeed.jsx  │  │
│                                         │ getUserMedia() API│  │
│                                         └───────────────────┘  │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTP REST (axios)
                               │ Authorization: Bearer <token>
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│                    FLASK BACKEND  :5000                          │
│                                                                  │
│  /api/signup     POST  →  auth.py → hash pw → store user        │
│  /api/login      POST  →  auth.py → verify  → return token      │
│  /api/verify     GET   →  auth.py → check token validity        │
│  /api/logout     POST  →  auth.py → invalidate token            │
│  /api/devices    GET   →  devices.py → list user's devices      │
│  /api/register-device  POST → devices.py → add device           │
│  /api/detection-alert  POST → devices.py → store AI alert       │
│                                                                  │
│  In-memory store (upgrade to MongoDB/SQLite for persistence)    │
└──────────────────────────────────────────────────────────────────┘
                               │  (future)
                               ▼
┌──────────────────────────────────────────────────────────────────┐
│              EDGE DEVICE (Camera Host Machine)                   │
│                                                                  │
│  detection.py                                                    │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  OpenCV VideoCapture → Frame Analysis                     │  │
│  │  BGSubtractor (motion) + HOG Descriptor (human)          │  │
│  │  On detection → POST /api/detection-alert to Flask       │  │
│  └───────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## Folder Structure

```
edge-ai-surveillance/
│
├── backend/
│   ├── app.py                  ← Flask entry point, CORS, blueprint registration
│   ├── detection.py            ← OpenCV edge AI script (run on camera device)
│   ├── requirements.txt        ← Python dependencies
│   │
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── auth.py             ← /signup /login /verify /logout
│   │   └── devices.py         ← /devices /register-device /detection-alert
│   │
│   └── models/
│       ├── __init__.py
│       ├── user_model.py       ← MongoDB/SQLite user schema (uncomment to activate)
│       └── device_model.py    ← MongoDB/SQLite device + alert schema
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── vite.config.js          ← Proxy /api/* → localhost:5000
    ├── package.json
    │
    └── src/
        ├── main.jsx            ← React entry point
        ├── App.jsx             ← Router + PrivateRoute guard
        │
        ├── pages/
        │   ├── Landing.jsx     ← Hero page with CTAs
        │   ├── Login.jsx       ← Email/password form → POST /api/login
        │   ├── Signup.jsx      ← Registration form → POST /api/signup
        │   └── Dashboard.jsx   ← Main view: camera + devices + stats
        │
        ├── components/
        │   ├── Navbar.jsx      ← Top bar with logo, user avatar, logout
        │   ├── CameraFeed.jsx  ← getUserMedia() live video component
        │   └── DeviceList.jsx  ← Registered devices CRUD
        │
        ├── services/
        │   └── api.js          ← Axios instance, all API calls, interceptors
        │
        └── styles/
            └── main.css        ← Design system, CSS variables, utilities
```

---

## Step-by-Step Setup

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Python | 3.10+ | https://python.org |
| Node.js | 18+ | https://nodejs.org |
| Git | any | https://git-scm.com |

---

### 1. Clone / Download the project

```bash
# If using git:
git clone <your-repo-url>
cd edge-ai-surveillance

# Or just cd into the folder you already have:
cd edge-ai-surveillance
```

---

### 2. Set up Python Backend

```bash
cd backend

# Create a virtual environment (recommended)
python -m venv venv

# Activate it:
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install flask flask-cors pymongo opencv-python numpy python-dotenv

# Or use requirements.txt:
pip install -r requirements.txt

# Start the Flask server
python app.py
```

You should see:
```
🚀 Starting Edge AI Surveillance Backend...
📡 API running at http://localhost:5000
 * Running on http://0.0.0.0:5000
```

---

### 3. Set up React Frontend

```bash
# Open a NEW terminal tab/window
cd edge-ai-surveillance/frontend

# Install Node dependencies
npm install

# Start the development server
npm run dev
```

You should see:
```
  VITE v5.x  ready in 400ms

  ➜  Local:   http://localhost:5173/
```

---

### 4. Open the app

Visit **http://localhost:5173** in your browser.

- Sign up for an account
- Log in → you'll be redirected to the Dashboard
- Click **Start Camera** to activate live feed
- Click **Add Device** to register the current device

---

## How React ↔ Flask Communication Works

```
React Form Submit
      │
      ▼
  api.js (axios)
  POST http://localhost:5173/api/login    ← Vite proxies this to :5000
      │
      ▼ (proxied by Vite to)
  Flask :5000/api/login
      │
      ├── Validate body (email, password)
      ├── Look up user in users_db
      ├── Compare password hashes
      └── Return { success, token, user }
      │
      ▼
  api.js receives response
      │
      ├── localStorage.setItem('auth_token', token)
      ├── localStorage.setItem('user', JSON.stringify(user))
      └── navigate('/dashboard')
      │
      ▼
  Dashboard loads
      │
      └── All future requests include:
          Authorization: Bearer <token>    ← via axios interceptor
```

---

## How Camera Access Works

```javascript
// CameraFeed.jsx

const stream = await navigator.mediaDevices.getUserMedia({
  video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  audio: false
});

videoRef.current.srcObject = stream;  // Attach to <video> element
videoRef.current.play();               // Show live feed
```

**Permission flow:**
1. User clicks "Start Camera"
2. Browser shows permission dialog
3. On allow → stream attached to `<video>` tag
4. On deny → error message shown with retry option

---

## How Device Linking Works

```
Device A (laptop)          Device B (mobile)
      │                          │
      ├── Sign up                ├── Log in (same account)
      ├── POST /register-device  ├── GET /devices
      └── Device saved           └── Sees Device A in list
           under user_id              (same user_id)
```

Both devices share the same `user_id`. Any device registered under that account appears in the device list across all logged-in sessions.

---

## Adding MongoDB (Production Database)

### 1. Install MongoDB

```bash
# macOS (Homebrew)
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community

# Or use MongoDB Atlas (cloud) — free tier available
# https://cloud.mongodb.com
```

### 2. Install pymongo

```bash
pip install pymongo
```

### 3. Update `backend/models/user_model.py`

Uncomment the MongoDB section at the bottom of the file. Then in `routes/auth.py`, replace the `users_db` dict operations with:

```python
from models.user_model import create_user, find_user_by_email, update_last_login

# In signup:
user = create_user(name, email, hash_password(password))

# In login:
user = find_user_by_email(email)
```

### User Schema (MongoDB)

```json
{
  "user_id": "uuid-string",
  "name": "Alex Johnson",
  "email": "alex@example.com",
  "password_hash": "sha256-or-bcrypt-hash",
  "created_at": "2025-01-01T00:00:00Z",
  "last_login": "2025-06-01T12:00:00Z",
  "is_active": true
}
```

### Device Schema (MongoDB)

```json
{
  "device_id": "uuid-string",
  "user_id": "linked-user-uuid",
  "name": "Front Door Camera",
  "type": "webcam",
  "status": "active",
  "ip": "192.168.1.10",
  "last_active": "2025-06-01T12:00:00Z",
  "registered_at": "2025-01-15T09:00:00Z",
  "ai_enabled": false
}
```

---

## Using SQLite Instead (Simpler, No Install Needed)

Uncomment the SQLite section in `models/user_model.py` and add to `app.py`:

```python
from models.user_model import init_db
with app.app_context():
    init_db()
```

This creates a local `surveillance.db` file — no server needed.

---

## Integrating Edge AI Detection (OpenCV)

### How it works

```
Camera Device runs detection.py
         │
         ▼
  OpenCV opens camera (VideoCapture)
         │
         ├── Background subtraction → motion area > threshold?
         │         YES → alert_type = "motion"
         │
         └── HOG descriptor → person detected with confidence > 0.5?
                   YES → alert_type = "human"
         │
         ▼
  POST /api/detection-alert  (with frame snapshot as base64)
         │
         ▼
  Flask stores alert in DB
         │
         ▼ (future: Flask-SocketIO)
  Push alert to all connected Dashboard clients
         │
         ▼
  Dashboard shows alert banner + snapshot thumbnail
```

### Run the detection script

```bash
# First, log in via the web app and copy your token
# Then run:
cd backend
python detection.py \
  --device-id YOUR_REGISTERED_DEVICE_ID \
  --token YOUR_AUTH_TOKEN \
  --camera 0
```

### Required packages

```bash
pip install opencv-python numpy requests
```

---

## Production Deployment Checklist

- [ ] Replace `SECRET_KEY` in `app.py` with a secure random string
- [ ] Use `bcrypt` instead of SHA-256 for password hashing
- [ ] Implement JWT with `PyJWT` (expiry + refresh tokens)
- [ ] Connect MongoDB or PostgreSQL (remove in-memory stores)
- [ ] Add Flask-SocketIO for real-time AI alerts
- [ ] Use HTTPS (nginx + certbot)
- [ ] Run Flask with gunicorn: `gunicorn app:app -w 4`
- [ ] Build React for production: `npm run build`

---

## Environment Variables

Create `backend/.env`:

```env
SECRET_KEY=your-very-secret-key-here
MONGO_URI=mongodb://localhost:27017/
FLASK_ENV=development
```

Load in `app.py`:

```python
from dotenv import load_dotenv
import os
load_dotenv()
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'fallback-key')
```

---

## API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/signup` | None | Create new account |
| POST | `/api/login` | None | Login, get token |
| GET | `/api/verify` | Bearer | Verify token |
| POST | `/api/logout` | Bearer | Invalidate token |
| GET | `/api/devices` | Bearer | List user devices |
| POST | `/api/register-device` | Bearer | Register new device |
| DELETE | `/api/devices/:id` | Bearer | Remove device |
| POST | `/api/devices/:id/heartbeat` | Bearer | Update device status |
| POST | `/api/detection-alert` | Bearer | Receive AI alert |

---

## Tech Stack Summary

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router 6, Vite |
| Styling | Pure CSS with custom properties |
| HTTP Client | Axios with interceptors |
| Backend | Python Flask 3, Flask-CORS |
| Auth | Token-based (JWT-ready) |
| Database | In-memory → MongoDB/SQLite |
| Camera | WebRTC `getUserMedia()` API |
| AI/CV | OpenCV, HOG, Background Subtraction |
| Fonts | Syne (display), DM Sans (body) |
