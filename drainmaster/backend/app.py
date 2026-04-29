from flask import Flask, jsonify, current_app, request, Response
from flask_cors import CORS
from config import Config, init_cloudinary, init_mongodb
from routes.report_routes import report_bp, init_report_model
from routes.auth_routes import auth_bp, init_auth_model
from werkzeug.security import generate_password_hash, check_password_hash
from bson.objectid import ObjectId
from datetime import datetime
import re
import json

# Define seeding helper early so it can be used at import
def seed_resolvers(db):
    try:
        if db.resolvers.count_documents({}) == 0:
            print('[SEED] Creating default resolver accounts')
            resolvers = [
                {'username': 'drain_worker1', 'password': 'Drain@123', 'role': 'Drainage Maintenance Worker', 'name': 'Drainage Worker 1', 'resolved_count': 1},
                {'username': 'plumber1', 'password': 'Plumb@123', 'role': 'Plumber', 'name': 'Plumber 1', 'resolved_count': 2},
                {'username': 'municipal_crew1', 'password': 'Crew@123', 'role': 'Municipal Maintenance Crew Member', 'name': 'Municipal Crew 1', 'resolved_count': 0},
                {'username': 'jet_operator1', 'password': 'Jet@123', 'role': 'Jetting Machine Operator', 'name': 'Jet Operator 1', 'resolved_count': 0},
                {'username': 'field_super1', 'password': 'Field Supervisor', 'role': 'Field Supervisor', 'name': 'Field Supervisor 1', 'resolved_count': 0},
                {'username': 'emergency_resp1', 'password': 'Emerg@123', 'role': 'Emergency Response Crew Member', 'name': 'Emergency Response 1', 'resolved_count': 0}
            ]
            to_insert = []
            for r in resolvers:
                to_insert.append({
                    'username': r['username'],
                    'password_hash': generate_password_hash(r['password']),
                    'role': r['role'],
                    'name': r['name'],
                    'resolved_reports': 0,
                    'resolved_count': r['resolved_count'],
                    'created_at': datetime.utcnow()
                })
            db.resolvers.insert_many(to_insert)
            print('[SEED] Resolvers seeded')
    except Exception as e:
        print(f'[SEED] Failed to seed resolvers: {e}')

# Initialize MongoDB client once at module level
db = init_mongodb()
# Ensure resolvers seeded at import time
try:
    if db is not None:
        seed_resolvers(db)
except Exception as e:
    print(f'[WARN] seed_resolvers at module import failed: {e}')

def create_app():
    """Application factory pattern"""
    app = Flask(__name__)
    
    # Load configuration
    app.config.from_object(Config)
    
    # Initialize CORS - More permissive for development
    CORS(app, 
         origins=["http://localhost:3000", "http://127.0.0.1:5000", "http://localhost:5000", "http://localhost:8000", "http://127.0.0.1:8000"],
         methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
         allow_headers=["Content-Type", "Authorization", "Content-Length", "Accept"],
         supports_credentials=True,
         expose_headers=["Content-Type", "Content-Length"]
    )
    
 # Add CORS headers to all responses
#  @app.after_request
#  def after_request(response):
#     response.headers.add('Access-Control-Allow-Origin', '*')
#    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
#   response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
#  return response
    
    # Initialize Cloudinary
    init_cloudinary()
    print("✅ Cloudinary initialized")
    
    # Check MongoDB initialization
    if db is None:
        print("❌ Failed to initialize MongoDB")
        return None
    app.db = db
    
    # Initialize report model
    init_report_model(db)
    print("✅ Report model initialized")
    
    # Initialize auth model
    init_auth_model(db)
    print("✅ Auth model initialized")
    
    # Seed resolver accounts (only when empty)
    try:
        seed_resolvers(db)
    except Exception as e:
        print(f'[WARN] seed_resolvers failed: {e}')

    # Register blueprints
    app.register_blueprint(report_bp)
    app.register_blueprint(auth_bp)
    print("✅ Blueprints registered")
    
    # Error handlers
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            'success': False,
            'error': 'Endpoint not found'
        }), 404
    
    @app.errorhandler(500)
    def internal_error(error):
        return jsonify({
            'success': False,
            'error': 'Internal server error'
        }), 500
    
    @app.errorhandler(413)
    def too_large(error):
        return jsonify({
            'success': False,
            'error': 'File too large (max 16MB)'
        }), 413
    
    # Health check endpoint
    @app.route('/health', methods=['GET'])
    def health_check():
        return jsonify({
            'success': True,
            'message': 'DrainMaster API is running',
            'status': 'healthy'
        }), 200
    
    # Root endpoint
    @app.route('/', methods=['GET'])
    def root():
        return jsonify({
            'success': True,
            'message': 'Welcome to DrainMaster API',
            'version': '1.0.0',
            'endpoints': {
                'health': '/health',
                'submit_report': '/api/report (POST)',
                'get_reports': '/api/reports (GET)',
                'get_report': '/api/report/<id> (GET)',
                'delete_report': '/api/report/<id> (DELETE)'
            }
        }), 200
    
    # User count endpoint
    @app.route('/api/users/count', methods=['GET'])
    def get_user_count():
        try:
            user_count = db.users.count_documents({})
            print(f"[DEBUG] User count: {user_count}")  # Debug print
            return jsonify({'count': user_count})
        except Exception as e:
            print(f"[ERROR] User count error: {e}")  # Debug print
            return jsonify({'count': 0, 'error': str(e)}), 500

    # Stats endpoint (total reports, resolved reports, active users)
    @app.route('/api/stats', methods=['GET'])
    def get_stats():
        try:
            total_reports = db.reports.count_documents({})

            # Sum resolved_count for all resolvers, treating missing/invalid as zero
            resolved_count = 0
            try:
                cursor = db.resolvers.find({}, {'resolved_count': 1})
                for r in cursor:
                    rc = r.get('resolved_count', 0)
                    val = 0
                    if isinstance(rc, (int, float)):
                        val = int(rc)
                    elif isinstance(rc, str):
                        try:
                            val = int(rc)
                        except Exception:
                            val = 0
                    # Debug print for each resolver
                    rid = str(r.get('username', r.get('_id', '')))
                    print(f"[STATS] Resolver {rid} resolved_count={val}")
                    resolved_count += val
            except Exception as e_inner:
                print(f"[WARN] Failed to compute resolved_count from resolvers collection: {e_inner}")
                resolved_count = 0

            stats = {
                'total_reports': total_reports,
                'resolved_count': resolved_count
            }
            print(f"[DEBUG] Stats: {stats}")
            return jsonify({'success': True, 'stats': stats})
        except Exception as e:
            print(f"[ERROR] Stats error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500
    
    @app.route('/api/solver/signup', methods=['POST'])
    def solver_signup():
        try:
            data = request.get_json() or {}
            username = data.get('username')
            password = data.get('password')
            name = data.get('name') or username
            if not username or not password:
                return jsonify({'success': False, 'error': 'username and password required'}), 400
            existing = db.resolvers.find_one({'username': username})
            if existing:
                return jsonify({'success': False, 'error': 'username already exists'}), 400
            resolver = {
                'username': username,
                'password_hash': generate_password_hash(password),
                'name': name,
                'created_at': datetime.utcnow()
            }
            res = db.resolvers.insert_one(resolver)
            resolver['_id'] = str(res.inserted_id)
            return jsonify({'success': True, 'resolver': {'_id': resolver['_id'], 'username': username, 'name': name}})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/solver/login', methods=['POST'])
    def solver_login():
        try:
            data = request.get_json() or {}
            username = data.get('username')
            password = data.get('password')
            if not username or not password:
                return jsonify({'success': False, 'error': 'username and password required'}), 400
            resolver = db.resolvers.find_one({'username': username})
            if not resolver or not check_password_hash(resolver.get('password_hash',''), password):
                return jsonify({'success': False, 'error': 'invalid credentials'}), 401
            resolver['_id'] = str(resolver['_id'])
            return jsonify({'success': True, 'resolver': {'_id': resolver['_id'], 'username': resolver['username'], 'name': resolver.get('name')}})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/report/<report_id>/claim', methods=['POST'])
    def claim_report(report_id):
        try:
            data = request.get_json() or {}
            resolver_id = data.get('resolver_id')
            resolver_name = data.get('resolver_name')
            # Ensure resolver exists
            resolver_doc = None
            if resolver_id:
                try:
                    resolver_doc = db.resolvers.find_one({'_id': ObjectId(resolver_id)})
                except Exception:
                    resolver_doc = None
            if not resolver_doc and resolver_name:
                resolver_doc = db.resolvers.find_one({'name': resolver_name})
            if not resolver_doc:
                return jsonify({'success': False, 'error': 'unauthorized resolver'}), 403

            # Check report current status
            report = db.reports.find_one({'_id': ObjectId(report_id)})
            if not report:
                return jsonify({'success': False, 'error': 'report not found'}), 404
            current_status = report.get('status')
            current_resolver_id = report.get('resolver_id')
            if current_status == 'resolved':
                return jsonify({'success': False, 'error': 'report already resolved'}), 409
            if current_status == 'claimed' and current_resolver_id and str(current_resolver_id) != str(resolver_doc.get('_id')):
                return jsonify({'success': False, 'error': 'report already claimed by another resolver'}), 409

            update = {
                '$set': {
                    'status': 'claimed',
                    'resolver_id': str(resolver_doc.get('_id')),
                    'resolver_name': resolver_doc.get('name') or resolver_name,
                    'claimed_at': datetime.utcnow()
                }
            }
            res = db.reports.update_one({'_id': ObjectId(report_id)}, update)
            if res.matched_count == 0:
                return jsonify({'success': False, 'error': 'report not found'}), 404

            # Notify reporter
            try:
                if report and report.get('user_id'):
                    db.notifications.insert_one({
                        'user_id': report.get('user_id'),
                        'type': 'claimed',
                        'message': f"Your report '{report.get('title','')}' has been claimed by {resolver_doc.get('name')}",
                        'report_id': str(report.get('_id')),
                        'created_at': datetime.utcnow(),
                        'read': False
                    })
            except Exception as e:
                print(f'[WARN] Failed to insert notification: {e}')

            return jsonify({'success': True})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/report/<report_id>/unclaim', methods=['POST'])
    def unclaim_report(report_id):
        try:
            data = request.get_json() or {}
            resolver_id = data.get('resolver_id')
            reporter_id = data.get('reporter_id')

            report = db.reports.find_one({'_id': ObjectId(report_id)})
            if not report:
                return jsonify({'success': False, 'error': 'report not found'}), 404

            # Only allow unclaim by current resolver or by original reporter
            allowed = False
            if resolver_id and report.get('resolver_id') and str(report.get('resolver_id')) == str(resolver_id):
                allowed = True
            if reporter_id and report.get('user_id') and str(report.get('user_id')) == str(reporter_id):
                allowed = True
            if not allowed:
                return jsonify({'success': False, 'error': 'unauthorized to unclaim'}), 403

            update = {'$unset': {'resolver_id': '', 'resolver_name': '', 'claimed_at': ''}, '$set': {'status': 'open'}}
            res = db.reports.update_one({'_id': ObjectId(report_id)}, update)
            if res.matched_count == 0:
                return jsonify({'success': False, 'error': 'report not found'}), 404

            # Notify reporter/resolver if needed
            try:
                if report and report.get('user_id'):
                    db.notifications.insert_one({
                        'user_id': report.get('user_id'),
                        'type': 'unclaimed',
                        'message': f"Your report '{report.get('title','')}' has been unclaimed",
                        'report_id': str(report.get('_id')),
                        'created_at': datetime.utcnow(),
                        'read': False
                    })
            except Exception as e:
                print(f'[WARN] Failed to insert unclaim notification: {e}')

            return jsonify({'success': True})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/notifications/<user_id>', methods=['GET'])
    def get_notifications(user_id):
        try:
            notes = list(db.notifications.find({'user_id': user_id}).sort('created_at', -1))
            for n in notes:
                n['_id'] = str(n['_id'])
                n['created_at'] = n.get('created_at').isoformat() if n.get('created_at') else None
            return jsonify({'success': True, 'notifications': notes})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500
    
    # Debug endpoint to list resolvers (for admin/dev only)
    @app.route('/api/debug/resolvers', methods=['GET'])
    def debug_list_resolvers():
        try:
            resolvers = list(db.resolvers.find({}, {'password_hash': 0}))
            for r in resolvers:
                r['_id'] = str(r['_id'])
            return jsonify({'success': True, 'resolvers': resolvers})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/reports/<report_id>/resolve', methods=['POST'])
    def resolve_report_plural(report_id):
        try:
            data = request.get_json() or {}
            resolver_id = data.get('resolver_id')
            # Ensure resolver exists
            resolver_doc = None
            if resolver_id:
                try:
                    resolver_doc = db.resolvers.find_one({'_id': ObjectId(resolver_id)})
                except Exception:
                    resolver_doc = None
            if not resolver_doc:
                return jsonify({'success': False, 'error': 'unauthorized resolver'}), 403

            update = {
                '$set': {
                    'status': 'resolved',
                    'resolved_at': datetime.utcnow()
                }
            }
            res = db.reports.update_one({'_id': ObjectId(report_id)}, update)
            if res.matched_count == 0:
                return jsonify({'success': False, 'error': 'report not found'}), 404

            # Increment resolved_count for the resolver
            try:
                db.resolvers.update_one({'_id': resolver_doc.get('_id')}, {'$inc': {'resolved_count': 1}})
            except Exception as e:
                print(f'[WARN] Failed to increment resolver resolved_count: {e}')

            # Notify reporter
            report = db.reports.find_one({'_id': ObjectId(report_id)})
            try:
                if report and report.get('user_id'):
                    db.notifications.insert_one({
                        'user_id': report.get('user_id'),
                        'type': 'resolved',
                        'message': f"Your report '{report.get('title','')}' was resolved by {resolver_doc.get('name')}",
                        'report_id': str(report.get('_id')),
                        'created_at': datetime.utcnow(),
                        'read': False
                    })
            except Exception as e:
                print(f'[WARN] Failed to insert notification: {e}')

            return jsonify({'success': True})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/debug/routes', methods=['GET'])
    def debug_routes():
        try:
            rules = []
            for rule in app.url_map.iter_rules():
                rules.append({'rule': str(rule), 'methods': list(rule.methods)})
            return jsonify({'success': True, 'routes': rules})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    # Ensure OPTIONS (preflight) returns a valid response to satisfy CORS
    @app.before_request
    def handle_preflight():
        if request.method == 'OPTIONS':
            # Return a default options response that includes CORS headers
            return current_app.make_default_options_response()
    
    return app

if __name__ == '__main__':
    app = create_app()
    if app:
        print("🚀 Starting DrainMaster API...")
        print("📍 API will be available at: http://localhost:5000")
        print("🔍 Health check: http://localhost:5000/health")
        app.run(
            host='0.0.0.0',
            port=5000,
            debug=True,
            threaded=True
        )
    else:
        print("❌ Failed to start application")
