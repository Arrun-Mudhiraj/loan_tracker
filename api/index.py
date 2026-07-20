import os
import json
import datetime
from flask import Flask, jsonify, request, make_response
from flask_cors import CORS
from werkzeug.security import check_password_hash
import jwt

app = Flask(__name__)

# Enable CORS for development
CORS(app, resources={r"/api/*": {"origins": "*"}})

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'local_loan_tracker_dev_jwt_secret_998877')
JWT_ALGORITHM = 'HS256'

def get_users_file_path():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base_dir, 'users_data', 'users.json')

def load_users():
    path = get_users_file_path()
    if not os.path.exists(path):
        return []
    try:
        with open(path, 'r') as f:
            return json.load(f)
    except Exception:
        return []

def add_security_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['X-XSS-Protection'] = '1; mode=block'
    response.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    response.headers['Content-Security-Policy'] = "default-src 'self'; frame-ancestors 'none';"
    return response

@app.after_request
def after_request(response):
    return add_security_headers(response)

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "timestamp": datetime.datetime.utcnow().isoformat()})

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    username = data.get('username')
    password = data.get('password')
    local_users = data.get('localUsers') or []

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400

    users = load_users()
    matched_user = None

    for user in users:
        if user.get('username') == username:
            matched_user = user
            break

    # If not found in predefined list, search local users
    if not matched_user:
        for user in local_users:
            if user.get('username') == username:
                matched_user = user
                break

    # To avoid username enumeration timing attacks, always check a dummy hash if user is not found,
    # and use the same error message for both non-existent users and incorrect passwords.
    dummy_hash = "scrypt:32768:8:1$8CF18mZmSVg2Rvti$2362e31394a7877d9da36c456d700bffe29662914a2777c41ef7827299c8085dddfb683d9832a317aa632b9da7315417a704189363bd6f4a1c64dbe49504b6b0"
    
    password_correct = False
    if matched_user:
        password_correct = check_password_hash(matched_user.get('passwordHash', ''), password)
    else:
        # Dummy verification
        check_password_hash(dummy_hash, password)

    if not matched_user or not password_correct:
        return jsonify({"error": "Invalid username or password"}), 401

    if not matched_user.get('active', True):
        return jsonify({"error": "Account is inactive"}), 403

    if matched_user.get('role') != 'admin':
        return jsonify({"error": "Access denied: admin role required"}), 403

    # Generate JWT Token
    payload = {
        'sub': matched_user.get('id'),
        'username': matched_user.get('username'),
        'role': matched_user.get('role'),
        'displayName': matched_user.get('displayName'),
        'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7)
    }

    try:
        token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    except Exception as e:
        return jsonify({"error": "Failed to generate token"}), 500

    return jsonify({
        "token": token,
        "user": {
            "id": matched_user.get('id'),
            "username": matched_user.get('username'),
            "displayName": matched_user.get('displayName'),
            "role": matched_user.get('role')
        }
    })

@app.route('/api/hash-password', methods=['POST'])
def hash_password():
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return jsonify({"error": "Authorization token required"}), 401

    token = auth_header.split(' ')[1]

    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get('username') != 'mohan':
            return jsonify({"error": "Access denied: Mohan privileges required"}), 403
    except Exception:
        return jsonify({"error": "Invalid token"}), 401

    data = request.get_json() or {}
    password = data.get('password')
    if not password:
        return jsonify({"error": "Password is required"}), 400

    from werkzeug.security import generate_password_hash
    hashed = generate_password_hash(password)
    return jsonify({"hash": hashed})

@app.route('/api/me', methods=['GET'])
def me():
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return jsonify({"error": "Authorization token required"}), 401

    token = auth_header.split(' ')[1]

    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return jsonify({
            "user": {
                "id": payload.get('sub'),
                "username": payload.get('username'),
                "displayName": payload.get('displayName'),
                "role": payload.get('role')
            }
        })
    except jwt.ExpiredSignatureError:
        return jsonify({"error": "Token has expired"}), 401
    except jwt.InvalidTokenError:
        return jsonify({"error": "Invalid token"}), 401

# For local development running directly with python api/index.py
if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
