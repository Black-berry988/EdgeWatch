"""
User Model
MongoDB schema definition using PyMongo
Activate when connecting a real database
"""

# ─── MongoDB User Schema ──────────────────────────────────────────────────────
#
# To use with MongoDB:
# 1. pip install pymongo
# 2. Set MONGO_URI environment variable
# 3. Uncomment the code below
#
# ─────────────────────────────────────────────────────────────────────────────

USER_SCHEMA = {
    "user_id": "string (UUID)",
    "name": "string",
    "email": "string (unique, indexed)",
    "password_hash": "string (SHA-256 or bcrypt)",
    "created_at": "datetime",
    "last_login": "datetime",
    "is_active": "boolean (default: True)"
}

# ─── Uncomment to activate MongoDB integration ───────────────────────────────

# from pymongo import MongoClient, ASCENDING
# from datetime import datetime
# import os
#
# client = MongoClient(os.environ.get('MONGO_URI', 'mongodb://localhost:27017/'))
# db = client['edge_ai_surveillance']
# users_collection = db['users']
#
# # Create unique index on email
# users_collection.create_index([('email', ASCENDING)], unique=True)
#
#
# def create_user(name: str, email: str, password_hash: str) -> dict:
#     """Insert a new user into MongoDB"""
#     user = {
#         'user_id': str(uuid.uuid4()),
#         'name': name,
#         'email': email.lower(),
#         'password_hash': password_hash,
#         'created_at': datetime.utcnow(),
#         'last_login': None,
#         'is_active': True
#     }
#     result = users_collection.insert_one(user)
#     user['_id'] = str(result.inserted_id)
#     return user
#
#
# def find_user_by_email(email: str) -> dict | None:
#     """Find a user by email address"""
#     user = users_collection.find_one({'email': email.lower()})
#     if user:
#         user['_id'] = str(user['_id'])
#     return user
#
#
# def update_last_login(email: str):
#     """Update the last login timestamp"""
#     users_collection.update_one(
#         {'email': email.lower()},
#         {'$set': {'last_login': datetime.utcnow()}}
#     )

# ─── SQLite Alternative ───────────────────────────────────────────────────────
#
# import sqlite3
#
# def init_db():
#     conn = sqlite3.connect('surveillance.db')
#     conn.execute('''
#         CREATE TABLE IF NOT EXISTS users (
#             id TEXT PRIMARY KEY,
#             name TEXT NOT NULL,
#             email TEXT UNIQUE NOT NULL,
#             password_hash TEXT NOT NULL,
#             created_at REAL NOT NULL,
#             last_login REAL
#         )
#     ''')
#     conn.commit()
#     conn.close()
