from flask import Blueprint, request, jsonify
from database import get_db
import hashlib
import uuid
import time

auth_bp = Blueprint('auth', __name__)

# Token store stays in memory (fast lookups, short-lived)
tokens_db = {}


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()


def generate_token(user_id: str, email: str) -> str:
    token = str(uuid.uuid4())
    tokens_db[token] = {
        'user_id': user_id,
        'email': email,
        'expires_at': time.time() + (24 * 60 * 60)
    }
    return token


def verify_token(token: str):
    if token not in tokens_db:
        return None
    data = tokens_db[token]
    if time.time() > data['expires_at']:
        del tokens_db[token]
        return None
    return data


@auth_bp.route('/signup', methods=['POST'])
def signup():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'message': 'No data provided'}), 400

    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not name or not email or not password:
        return jsonify({'success': False, 'message': 'All fields are required'}), 400
    if len(password) < 6:
        return jsonify({'success': False, 'message': 'Password must be at least 6 characters'}), 400
    if '@' not in email:
        return jsonify({'success': False, 'message': 'Invalid email'}), 400

    conn = get_db()

    # Check if email already exists
    existing = conn.execute(
        "SELECT id FROM users WHERE email = ?", (email,)
    ).fetchone()

    if existing:
        conn.close()
        return jsonify({'success': False, 'message': 'Email already registered'}), 409

    user_id = str(uuid.uuid4())
    conn.execute(
        "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
        (user_id, name, email, hash_password(password), time.time())
    )
    conn.commit()
    conn.close()

    token = generate_token(user_id, email)
    return jsonify({
        'success': True,
        'message': 'Account created',
        'token': token,
        'user': {'id': user_id, 'name': name, 'email': email}
    }), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'message': 'No data provided'}), 400

    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({'success': False, 'message': 'Email and password required'}), 400

    conn = get_db()
    user = conn.execute(
        "SELECT * FROM users WHERE email = ?", (email,)
    ).fetchone()
    conn.close()

    if not user or user['password_hash'] != hash_password(password):
        return jsonify({'success': False, 'message': 'Invalid email or password'}), 401

    token = generate_token(user['id'], email)
    return jsonify({
        'success': True,
        'message': 'Login successful',
        'token': token,
        'user': {'id': user['id'], 'name': user['name'], 'email': email}
    }), 200


@auth_bp.route('/verify', methods=['GET'])
def verify():
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return jsonify({'success': False, 'message': 'No token'}), 401

    token_data = verify_token(auth_header.split(' ')[1])
    if not token_data:
        return jsonify({'success': False, 'message': 'Invalid or expired token'}), 401

    conn = get_db()
    user = conn.execute(
        "SELECT * FROM users WHERE email = ?", (token_data['email'],)
    ).fetchone()
    conn.close()

    if not user:
        return jsonify({'success': False, 'message': 'User not found'}), 404

    return jsonify({
        'success': True,
        'user': {'id': user['id'], 'name': user['name'], 'email': user['email']}
    }), 200


@auth_bp.route('/logout', methods=['POST'])
def logout():
    auth_header = request.headers.get('Authorization', '')
    if auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
        tokens_db.pop(token, None)
    return jsonify({'success': True, 'message': 'Logged out'}), 200