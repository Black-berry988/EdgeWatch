from flask import Blueprint, request, jsonify
from database import get_db
from routes.auth import verify_token
import uuid
import time

devices_bp = Blueprint('devices', __name__)


def get_current_user(req):
    auth_header = req.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None
    return verify_token(auth_header.split(' ')[1])


@devices_bp.route('/devices', methods=['GET'])
def get_devices():
    user = get_current_user(request)
    if not user:
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM devices WHERE user_id = ?", (user['user_id'],)
    ).fetchall()
    conn.close()

    devices = [dict(row) for row in rows]
    return jsonify({'success': True, 'devices': devices}), 200


@devices_bp.route('/register-device', methods=['POST'])
def register_device():
    user = get_current_user(request)
    if not user:
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    data = request.get_json()
    if not data or not data.get('name', '').strip():
        return jsonify({'success': False, 'message': 'Device name required'}), 400

    device_id = str(uuid.uuid4())
    now = time.time()

    conn = get_db()
    conn.execute(
        """INSERT INTO devices
           (id, user_id, name, type, status, ip, last_active, registered_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            device_id,
            user['user_id'],
            data['name'].strip(),
            data.get('type', 'webcam'),
            'active',
            request.remote_addr,
            now,
            now
        )
    )
    conn.commit()
    conn.close()

    return jsonify({
        'success': True,
        'message': 'Device registered',
        'device': {
            'id': device_id,
            'user_id': user['user_id'],
            'name': data['name'].strip(),
            'type': data.get('type', 'webcam'),
            'status': 'active',
            'last_active': now,
            'registered_at': now
        }
    }), 201


@devices_bp.route('/devices/<device_id>', methods=['DELETE'])
def delete_device(device_id):
    user = get_current_user(request)
    if not user:
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    conn = get_db()
    result = conn.execute(
        "DELETE FROM devices WHERE id = ? AND user_id = ?",
        (device_id, user['user_id'])
    )
    conn.commit()
    conn.close()

    if result.rowcount == 0:
        return jsonify({'success': False, 'message': 'Device not found'}), 404

    return jsonify({'success': True, 'message': 'Device removed'}), 200


@devices_bp.route('/devices/<device_id>/heartbeat', methods=['POST'])
def heartbeat(device_id):
    user = get_current_user(request)
    if not user:
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401

    conn = get_db()
    conn.execute(
        "UPDATE devices SET last_active = ?, status = 'active' WHERE id = ? AND user_id = ?",
        (time.time(), device_id, user['user_id'])
    )
    conn.commit()
    conn.close()

    return jsonify({'success': True}), 200