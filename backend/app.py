"""
Edge AI Smart Surveillance System - Flask Backend
Main application entry point
"""

from flask import Flask
from flask_cors import CORS
from routes.auth import auth_bp
from routes.devices import devices_bp
from routes.detection import detection_bp 
from database import init_db  

app = Flask(__name__)
app.config['SECRET_KEY'] = 'edge-ai-surveillance-secret-key-change-in-production'

# Enable CORS for React frontend running on localhost:5173
CORS(app, resources={
    r"/api/*": {
        "origins": ["http://localhost:5173", "http://localhost:3000"],
        "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})
init_db()  

# Register blueprints
app.register_blueprint(auth_bp, url_prefix='/api')
app.register_blueprint(devices_bp, url_prefix='/api')
app.register_blueprint(detection_bp, url_prefix='/api')

@app.route('/')
def index():
    return {'message': 'Edge AI Surveillance API is running', 'version': '1.0.0'}

@app.route('/api/health')
def health():
    return {'status': 'ok', 'service': 'edge-ai-surveillance'}

if __name__ == '__main__':
    print("🚀 Starting Edge AI Surveillance Backend...")
    print("📡 API running at http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)
