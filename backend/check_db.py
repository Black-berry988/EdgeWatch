import sqlite3

conn = sqlite3.connect('surveillance.db')

print('--- USERS ---')
users = conn.execute('SELECT id, name, email, created_at FROM users').fetchall()
if not users:
    print('No users yet')
for row in users:
    print(f"ID: {row[0]}")
    print(f"Name: {row[1]}")
    print(f"Email: {row[2]}")
    print('---')

print('\n--- DEVICES ---')
devices = conn.execute('SELECT id, name, type, status FROM devices').fetchall()
if not devices:
    print('No devices yet')
for row in devices:
    print(f"ID: {row[0]}")
    print(f"Name: {row[1]}")
    print(f"Type: {row[2]}")
    print(f"Status: {row[3]}")
    print('---')

conn.close()