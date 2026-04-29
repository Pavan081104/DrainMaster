from flask import Blueprint, request, jsonify
from werkzeug.utils import secure_filename
import os
import uuid
from models.report_model import ReportModel
from utils.cloudinary_upload import upload_image_to_cloudinary
from config import Config

# Create blueprint
report_bp = Blueprint('report', __name__, url_prefix='/api')

# Initialize report model (will be set in app.py)
report_model = None

def init_report_model(db):
    """Initialize the report model with database connection"""
    global report_model
    report_model = ReportModel(db)

@report_bp.route('/report', methods=['POST'])
def submit_report():
    """
    Submit a new drainage issue report
    
    Expected form data:
    - image: Image file
    - description: Text description of the issue
    - latitude: Latitude coordinate
    - longitude: Longitude coordinate
    """
    try:
        # Check if request has file
        if 'image' not in request.files and 'photo' not in request.files:
            return jsonify({
                'success': False,
                'error': 'No image file provided'
            }), 400
        
        # Get image file (try both field names)
        image_file = request.files.get('image') or request.files.get('photo')
        
        # Check if file is empty
        if not image_file or image_file.filename == '':
            return jsonify({
                'success': False,
                'error': 'No image file selected'
            }), 400
        
        # Get form data
        title = request.form.get('title', '').strip()
        description = request.form.get('description', '').strip()
        severity = request.form.get('severity', '').strip()
        latitude = request.form.get('latitude', '').strip()
        longitude = request.form.get('longitude', '').strip()
        
        # Validate required fields
        if not title:
            return jsonify({
                'success': False,
                'error': 'Title is required'
            }), 400
        
        if not description:
            return jsonify({
                'success': False,
                'error': 'Description is required'
            }), 400
        
        if not severity:
            return jsonify({
                'success': False,
                'error': 'Severity level is required'
            }), 400
        
        # Validate severity
        valid_severities = ['low', 'medium', 'high', 'critical']
        if severity not in valid_severities:
            return jsonify({
                'success': False,
                'error': 'Invalid severity level'
            }), 400
        
        if not latitude or not longitude:
            return jsonify({
                'success': False,
                'error': 'Latitude and longitude are required'
            }), 400
        
        # Validate coordinates
        try:
            lat = float(latitude)
            lng = float(longitude)
            if not (-90 <= lat <= 90) or not (-180 <= lng <= 180):
                return jsonify({
                    'success': False,
                    'error': 'Invalid coordinates'
                }), 400
        except (ValueError, TypeError):
            return jsonify({
                'success': False,
                'error': 'Invalid coordinate format'
            }), 400
        
        # Upload image to Cloudinary
        upload_result = upload_image_to_cloudinary(image_file)
        
        if not upload_result['success']:
            return jsonify({
                'success': False,
                'error': f'Image upload failed: {upload_result["error"]}'
            }), 500
        
        # Get user ID from form (for authenticated users)
        user_id = request.form.get('user_id')
        if not user_id:
            return jsonify({
                'success': False,
                'error': 'User ID is required. Please log in first.'
            }), 400
        
        # Verify user exists
        from bson import ObjectId
        if not ObjectId.is_valid(user_id):
            return jsonify({
                'success': False,
                'error': 'Invalid user ID'
            }), 400
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        user = report_model.users_collection.find_one({'_id': ObjectId(user_id)})
        if not user:
            return jsonify({
                'success': False,
                'error': 'User not found. Please log in again.'
            }), 404
        
        # Prepare report data
        report_data = {
            'title': title,
            'description': description,
            'severity': severity,
            'image_url': upload_result['url'],
            'public_id': upload_result['public_id'],
            'latitude': lat,
            'longitude': lng,
            'image_width': upload_result.get('width'),
            'image_height': upload_result.get('height'),
            'user_id': str(user['_id']),
            'user_name': user.get('username', user.get('name', 'Anonymous'))
        }
        
        # Save to database
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.insert_report(report_data)
        
        if not result['success']:
            # If database insert fails, delete uploaded image
            delete_image_from_cloudinary(upload_result['public_id'])
            return jsonify({
                'success': False,
                'error': f'Failed to save report: {result["error"]}'
            }), 500
        
        return jsonify({
            'success': True,
            'message': 'Report submitted successfully',
            'report_id': result['report_id'],
            'image_url': upload_result['url']
        }), 201
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/reports', methods=['GET'])
def get_reports():
    """
    Get all drainage reports
    
    Query parameters:
    - limit: Maximum number of reports to return (default: 100)
    """
    try:
        # Get limit parameter
        limit = request.args.get('limit', 100, type=int)
        if limit > 1000:  # Prevent excessive requests
            limit = 1000
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.get_all_reports(limit=limit)
        
        if not result['success']:
            return jsonify({
                'success': False,
                'error': f'Failed to fetch reports: {result["error"]}'
            }), 500
        
        return jsonify({
            'success': True,
            'reports': result['reports'],
            'count': result['count']
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/report/<report_id>', methods=['GET'])
def get_report(report_id):
    """
    Get a specific report by ID
    """
    try:
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.get_report_by_id(report_id)
        
        if not result['success']:
            return jsonify({
                'success': False,
                'error': result['error']
            }), 404 if 'not found' in result['error'].lower() else 500
        
        return jsonify({
            'success': True,
            'report': result['report']
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/report/<report_id>', methods=['DELETE'])
def delete_report(report_id):
    """
    Delete a report by ID
    """
    try:
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.delete_report(report_id)
        
        if not result['success']:
            return jsonify({
                'success': False,
                'error': result['error']
            }), 404 if 'not found' in result['error'].lower() else 500
        
        return jsonify({
            'success': True,
            'message': result['message']
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

# Import the delete function for use in submit_report
from utils.cloudinary_upload import delete_image_from_cloudinary

@report_bp.route('/user', methods=['POST'])
def create_user():
    """
    Create or get a user by device ID
    """
    try:
        data = request.get_json()
        device_id = data.get('device_id')
        
        if not device_id:
            return jsonify({
                'success': False,
                'error': 'Device ID is required'
            }), 400
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.create_or_get_user({'device_id': device_id})
        
        if not result['success']:
            return jsonify({
                'success': False,
                'error': f'User creation failed: {result["error"]}'
            }), 500
        
        return jsonify({
            'success': True,
            'user': result['user']
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/user/<user_id>/reports', methods=['GET'])
def get_user_reports(user_id):
    """
    Get reports by a specific user
    """
    try:
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.get_user_reports(user_id)
        
        if not result['success']:
            return jsonify({
                'success': False,
                'error': result['error']
            }), 500
        
        return jsonify({
            'success': True,
            'reports': result['reports']
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/report/<report_id>/upvote', methods=['POST', 'OPTIONS'])
def upvote_report(report_id):
    """
    Upvote or remove upvote from a report
    """
    # Handle preflight OPTIONS request
    if request.method == 'OPTIONS':
        response = jsonify({'success': True})
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type')
        response.headers.add('Access-Control-Allow-Methods', 'POST, OPTIONS')
        return response, 200
    
    try:
        data = request.get_json()
        user_id = data.get('user_id')
        
        if not user_id:
            return jsonify({
                'success': False,
                'error': 'User ID is required'
            }), 400
        
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        result = report_model.upvote_report(report_id, user_id)
        
        if not result['success']:
            return jsonify({
                'success': False,
                'error': result['error']
            }), 500
        
        response = jsonify({
            'success': True,
            'action': result['action'],
            'upvotes': result['upvotes']
        })
        response.headers.add('Access-Control-Allow-Origin', '*')
        return response, 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/stats', methods=['GET'])
def get_stats():
    """
    Get application statistics
    """
    try:
        if not report_model:
            return jsonify({
                'success': False,
                'error': 'Database not initialized'
            }), 500
        
        stats = report_model.get_stats()
        
        return jsonify({
            'success': True,
            'stats': stats
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': f'Unexpected error: {str(e)}'
        }), 500

@report_bp.route('/report/<report_id>/comment', methods=['POST'])
def add_comment(report_id):
    """
    Add a comment to a report
    JSON body: { user_id, user_name, text }
    """
    try:
        data = request.get_json()
        user_id = data.get('user_id')
        user_name = data.get('user_name', 'Anonymous')
        text = data.get('text', '').strip()
        if not user_id or not text:
            return jsonify({'success': False, 'error': 'user_id and text are required'}), 400
        result = report_model.add_comment(report_id, {'user_id': user_id, 'user_name': user_name, 'text': text})
        if result['success']:
            return jsonify({'success': True, 'comment': result['comment']}), 201
        else:
            return jsonify({'success': False, 'error': result['error']}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@report_bp.route('/report/<report_id>/comments', methods=['GET'])
def get_comments(report_id):
    """
    Get all comments for a report
    """
    try:
        result = report_model.get_comments(report_id)
        if result['success']:
            return jsonify({'success': True, 'comments': result['comments']}), 200
        else:
            return jsonify({'success': False, 'error': result['error']}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@report_bp.route('/report/<report_id>/comment/<comment_id>', methods=['DELETE'])
def delete_comment(report_id, comment_id):
    """
    Delete a comment from a report (user must be author)
    JSON body: { user_id }
    """
    try:
        data = request.get_json()
        user_id = data.get('user_id')
        if not user_id:
            return jsonify({'success': False, 'error': 'user_id is required'}), 400
        result = report_model.delete_comment(report_id, comment_id, user_id)
        if result['success']:
            return jsonify({'success': True}), 200
        else:
            return jsonify({'success': False, 'error': result['error']}), 403
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@report_bp.route('/user/<user_id>/comments', methods=['GET'])
def get_user_comments(user_id):
    """
    Get all comments made by a user across all reports
    """
    try:
        result = report_model.get_user_comments(user_id)
        if result['success']:
            return jsonify({'success': True, 'comments': result['comments']}), 200
        else:
            return jsonify({'success': False, 'error': result['error']}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
