from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from models.report_model import ReportModel
from config import Config
import re

# Create blueprint
auth_bp = Blueprint('auth', __name__, url_prefix='/api')

# Initialize report model (will be set in app.py)
report_model = None

def init_auth_model(db):
    """Initialize the auth model with database connection"""
    global report_model
    report_model = ReportModel(db)

@auth_bp.route('/signup', methods=['POST'])
def signup():
    """
    User registration endpoint
    
    Expected JSON data:
    - username: String (3-20 characters, alphanumeric)
    - email: Valid email format
    - password: String (min 6 characters)
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({
                'success': False,
                'error': 'No data provided'
            }), 400
        
        username = data.get('username', '').strip()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        # Validation
        if not username or not email or not password:
            return jsonify({
                'success': False,
                'error': 'Username, email, and password are required'
            }), 400
        
        # Username validation (3-20 chars, alphanumeric + underscore)
        if not re.match(r'^[a-zA-Z0-9_]{3,20}$', username):
            return jsonify({
                'success': False,
                'error': 'Username must be 3-20 characters, alphanumeric and underscore only'
            }), 400
        
        # Email validation
        email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_pattern, email):
            return jsonify({
                'success': False,
                'error': 'Please enter a valid email address'
            }), 400
        
        # Password validation (min 6 chars)
        if len(password) < 6:
            return jsonify({
                'success': False,
                'error': 'Password must be at least 6 characters long'
            }), 400
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        # Check if username already exists
        existing_username = report_model.users_collection.find_one({'username': username})
        if existing_username:
            return jsonify({
                'success': False,
                'error': 'Username already exists'
            }), 409
        
        # Check if email already exists
        existing_email = report_model.users_collection.find_one({'email': email})
        if existing_email:
            return jsonify({
                'success': False,
                'error': 'Email already registered'
            }), 409
        
        # Create user
        user_data = {
            'username': username,
            'email': email,
            'password_hash': generate_password_hash(password),
            'created_at': report_model.get_current_time(),
            'updated_at': report_model.get_current_time(),
            'reports_count': 0,
            'upvotes_given': 0
        }
        
        result = report_model.users_collection.insert_one(user_data)
        user_data['_id'] = str(result.inserted_id)
        
        # Remove password hash from response
        del user_data['password_hash']
        
        return jsonify({
            'success': True,
            'message': 'User registered successfully',
            'user': user_data
        }), 201
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Registration failed: {str(e)}'
        }), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    """
    User login endpoint
    
    Expected JSON data:
    - email: User's email
    - password: User's password
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({
                'success': False,
                'error': 'No data provided'
            }), 400
        
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        if not email or not password:
            return jsonify({
                'success': False,
                'error': 'Email and password are required'
            }), 400
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        # Find user by email
        user = report_model.users_collection.find_one({'email': email})
        
        if not user:
            return jsonify({
                'success': False,
                'error': 'Invalid email or password'
            }), 401
        
        # Check password
        if not check_password_hash(user['password_hash'], password):
            return jsonify({
                'success': False,
                'error': 'Invalid email or password'
            }), 401
        
        # Convert ObjectId to string
        user['_id'] = str(user['_id'])
        
        # Remove password hash from response
        del user['password_hash']
        
        return jsonify({
            'success': True,
            'message': 'Login successful',
            'user': user
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Login failed: {str(e)}'
        }), 500

@auth_bp.route('/profile/<user_id>', methods=['GET'])
def get_profile(user_id):
    """
    Get user profile by ID
    """
    try:
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        from bson import ObjectId
        if not ObjectId.is_valid(user_id):
            return jsonify({
                'success': False,
                'error': 'Invalid user ID'
            }), 400
        
        user = report_model.users_collection.find_one({'_id': ObjectId(user_id)})
        
        if not user:
            return jsonify({
                'success': False,
                'error': 'User not found'
            }), 404
        
        # Convert ObjectId to string
        user['_id'] = str(user['_id'])
        
        # Remove password hash from response
        if 'password_hash' in user:
            del user['password_hash']
        
        return jsonify({
            'success': True,
            'user': user
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Failed to fetch profile: {str(e)}'
        }), 500

@auth_bp.route('/profile/<user_id>', methods=['PUT'])
def update_profile(user_id):
    """
    Update user profile
    
    Expected JSON data:
    - username: New username (optional)
    - email: New email (optional)
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({
                'success': False,
                'error': 'No data provided'
            }), 400
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        from bson import ObjectId
        if not ObjectId.is_valid(user_id):
            return jsonify({
                'success': False,
                'error': 'Invalid user ID'
            }), 400
        
        # Check if user exists
        user = report_model.users_collection.find_one({'_id': ObjectId(user_id)})
        if not user:
            return jsonify({
                'success': False,
                'error': 'User not found'
            }), 404
        
        update_data = {}
        
        # Update username if provided
        if 'username' in data:
            username = data['username'].strip()
            if not re.match(r'^[a-zA-Z0-9_]{3,20}$', username):
                return jsonify({
                    'success': False,
                    'error': 'Username must be 3-20 characters, alphanumeric and underscore only'
                }), 400
            
            # Check if username is already taken by another user
            existing_username = report_model.users_collection.find_one({
                'username': username,
                '_id': {'$ne': ObjectId(user_id)}
            })
            if existing_username:
                return jsonify({
                    'success': False,
                    'error': 'Username already exists'
                }), 409
            
            update_data['username'] = username
        
        # Update email if provided
        if 'email' in data:
            email = data['email'].strip().lower()
            email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
            if not re.match(email_pattern, email):
                return jsonify({
                    'success': False,
                    'error': 'Please enter a valid email address'
                }), 400
            
            # Check if email is already taken by another user
            existing_email = report_model.users_collection.find_one({
                'email': email,
                '_id': {'$ne': ObjectId(user_id)}
            })
            if existing_email:
                return jsonify({
                    'success': False,
                    'error': 'Email already registered'
                }), 409
            
            update_data['email'] = email
        
        if not update_data:
            return jsonify({
                'success': False,
                'error': 'No valid fields to update'
            }), 400
        
        # Add updated timestamp
        update_data['updated_at'] = report_model.get_current_time()
        
        # Update user
        result = report_model.users_collection.update_one(
            {'_id': ObjectId(user_id)},
            {'$set': update_data}
        )
        
        if result.modified_count == 0:
            return jsonify({
                'success': False,
                'error': 'No changes made'
            }), 400
        
        # Get updated user
        updated_user = report_model.users_collection.find_one({'_id': ObjectId(user_id)})
        updated_user['_id'] = str(updated_user['_id'])
        
        # Remove password hash from response
        if 'password_hash' in updated_user:
            del updated_user['password_hash']
        
        return jsonify({
            'success': True,
            'message': 'Profile updated successfully',
            'user': updated_user
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Failed to update profile: {str(e)}'
        }), 500 

@auth_bp.route('/user/<user_id>/profile', methods=['GET'])
def user_profile(user_id):
    """
    Get user profile info, their reports, upvotes, and comments
    """
    try:
        from bson import ObjectId
        if not report_model:
            return jsonify({'success': False, 'error': 'Database not initialized'}), 500
        if not ObjectId.is_valid(user_id):
            return jsonify({'success': False, 'error': 'Invalid user ID'}), 400
        user = report_model.users_collection.find_one({'_id': ObjectId(user_id)})
        if not user:
            return jsonify({'success': False, 'error': 'User not found'}), 404
        user['_id'] = str(user['_id'])
        if 'password_hash' in user:
            del user['password_hash']
        # Get reports
        reports_result = report_model.get_user_reports(user_id)
        reports = reports_result['reports'] if reports_result['success'] else []
        # Get upvotes (sum of upvotes on their reports)
        upvotes = sum(r.get('upvotes', 0) for r in reports)
        # Get comments
        comments_result = report_model.get_user_comments(user_id)
        comments = comments_result['comments'] if comments_result['success'] else []
        return jsonify({
            'success': True,
            'user': user,
            'reports': reports,
            'upvotes': upvotes,
            'comments': comments
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500 