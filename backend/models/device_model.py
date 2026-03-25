"""
Device Model
MongoDB schema definition for camera devices
"""

DEVICE_SCHEMA = {
    "device_id": "string (UUID)",
    "user_id": "string (FK → users.user_id)",
    "name": "string (e.g. 'Front Door Camera')",
    "type": "string ('webcam' | 'ip_camera' | 'mobile')",
    "status": "string ('active' | 'offline' | 'idle')",
    "ip": "string (device IP address)",
    "last_active": "datetime",
    "registered_at": "datetime",
    "stream_url": "string (optional, for IP cameras)",
    "ai_enabled": "boolean (default: False)"
}

# ─── Uncomment to activate MongoDB integration ───────────────────────────────

# from pymongo import MongoClient, ASCENDING
# from datetime import datetime
# import os, uuid
#
# client = MongoClient(os.environ.get('MONGO_URI', 'mongodb://localhost:27017/'))
# db = client['edge_ai_surveillance']
# devices_collection = db['devices']
#
# devices_collection.create_index([('user_id', ASCENDING)])
# devices_collection.create_index([('device_id', ASCENDING)], unique=True)
#
#
# def register_device(user_id: str, name: str, device_type: str, ip: str) -> dict:
#     device = {
#         'device_id': str(uuid.uuid4()),
#         'user_id': user_id,
#         'name': name,
#         'type': device_type,
#         'status': 'active',
#         'ip': ip,
#         'last_active': datetime.utcnow(),
#         'registered_at': datetime.utcnow(),
#         'stream_url': None,
#         'ai_enabled': False
#     }
#     devices_collection.insert_one(device)
#     return device
#
#
# def get_user_devices(user_id: str) -> list:
#     devices = list(devices_collection.find({'user_id': user_id}))
#     for d in devices:
#         d['_id'] = str(d['_id'])
#     return devices
#
#
# def update_device_heartbeat(device_id: str):
#     devices_collection.update_one(
#         {'device_id': device_id},
#         {'$set': {'last_active': datetime.utcnow(), 'status': 'active'}}
#     )

# ─── Alert Schema (for future AI detection) ──────────────────────────────────

ALERT_SCHEMA = {
    "alert_id": "string (UUID)",
    "device_id": "string (FK → devices.device_id)",
    "user_id": "string (FK → users.user_id)",
    "alert_type": "string ('motion' | 'human' | 'unknown')",
    "confidence": "float (0.0 - 1.0)",
    "frame_snapshot": "string (base64 encoded image, optional)",
    "timestamp": "datetime",
    "acknowledged": "boolean (default: False)"
}
