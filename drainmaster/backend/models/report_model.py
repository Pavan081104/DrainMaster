from datetime import datetime
from bson import ObjectId
from pymongo.errors import PyMongoError
import uuid

class ReportModel:
    """Model class for handling drainage report operations"""
    
    def __init__(self, db):
        self.db = db
        self.collection = db.reports
        self.users_collection = db.users
    
    def get_current_time(self):
        """Get current UTC time"""
        return datetime.utcnow()
    
    def insert_report(self, report_data):
        """
        Insert a new drainage report into MongoDB
        
        Args:
            report_data (dict): Report data containing description, image_url, latitude, longitude
        
        Returns:
            dict: Success status and report ID or error message
        """
        try:
            # Add timestamp and user info
            report_data['created_at'] = datetime.utcnow()
            report_data['updated_at'] = datetime.utcnow()
            report_data['upvotes'] = 0
            report_data['upvoted_by'] = []
            
            # Validate required fields
            required_fields = ['title', 'description', 'severity', 'image_url', 'latitude', 'longitude']
            for field in required_fields:
                if field not in report_data or not report_data[field]:
                    return {'success': False, 'error': f'Missing required field: {field}'}
            
            # Validate coordinates
            try:
                lat = float(report_data['latitude'])
                lng = float(report_data['longitude'])
                if not (-90 <= lat <= 90) or not (-180 <= lng <= 180):
                    return {'success': False, 'error': 'Invalid coordinates'}
            except (ValueError, TypeError):
                return {'success': False, 'error': 'Invalid coordinate format'}
            
            # Insert into database
            result = self.collection.insert_one(report_data)
            
            return {
                'success': True,
                'report_id': str(result.inserted_id),
                'message': 'Report submitted successfully'
            }
            
        except PyMongoError as e:
            return {'success': False, 'error': f'Database error: {str(e)}'}
        except Exception as e:
            return {'success': False, 'error': f'Unexpected error: {str(e)}'}
    
    def create_or_get_user(self, user_data):
        """
        Create a new user or get existing user
        """
        try:
            # Check if user exists
            existing_user = self.users_collection.find_one({'device_id': user_data['device_id']})
            
            if existing_user:
                return {'success': True, 'user': existing_user}
            
            # Create new user
            user_data['created_at'] = datetime.utcnow()
            user_data['updated_at'] = datetime.utcnow()
            user_data['reports_count'] = 0
            
            result = self.users_collection.insert_one(user_data)
            user_data['_id'] = str(result.inserted_id)
            
            return {'success': True, 'user': user_data}
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def get_user_reports(self, user_id, limit=50):
        """
        Get reports by a specific user
        """
        try:
            cursor = self.collection.find({'user_id': user_id}).sort('created_at', -1).limit(limit)
            
            reports = []
            for report in cursor:
                report['_id'] = str(report['_id'])
                if 'created_at' in report:
                    report['created_at'] = report['created_at'].isoformat()
                if 'updated_at' in report:
                    report['updated_at'] = report['updated_at'].isoformat()
                reports.append(report)
            
            return {'success': True, 'reports': reports}
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def upvote_report(self, report_id, user_id):
        """
        Upvote a report
        """
        try:
            if not ObjectId.is_valid(report_id):
                return {'success': False, 'error': 'Invalid report ID'}
            
            report = self.collection.find_one({'_id': ObjectId(report_id)})
            if not report:
                return {'success': False, 'error': 'Report not found'}
            
            # Check if user already upvoted
            if user_id in report.get('upvoted_by', []):
                # Remove upvote
                self.collection.update_one(
                    {'_id': ObjectId(report_id)},
                    {
                        '$pull': {'upvoted_by': user_id},
                        '$inc': {'upvotes': -1}
                    }
                )
                return {'success': True, 'action': 'removed', 'upvotes': report.get('upvotes', 0) - 1}
            else:
                # Add upvote
                self.collection.update_one(
                    {'_id': ObjectId(report_id)},
                    {
                        '$push': {'upvoted_by': user_id},
                        '$inc': {'upvotes': 1}
                    }
                )
                return {'success': True, 'action': 'added', 'upvotes': report.get('upvotes', 0) + 1}
                
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def get_all_reports(self, limit=100):
        """
        Fetch all drainage reports from MongoDB
        
        Args:
            limit (int): Maximum number of reports to return
        
        Returns:
            dict: Success status and list of reports or error message
        """
        try:
            # Get reports sorted by creation date (newest first)
            cursor = self.collection.find().sort('created_at', -1).limit(limit)
            
            reports = []
            for report in cursor:
                # Convert ObjectId to string for JSON serialization
                report['_id'] = str(report['_id'])
                # Convert datetime to ISO format
                if 'created_at' in report:
                    report['created_at'] = report['created_at'].isoformat()
                if 'updated_at' in report:
                    report['updated_at'] = report['updated_at'].isoformat()
                reports.append(report)
            
            return {
                'success': True,
                'reports': reports,
                'count': len(reports)
            }
            
        except PyMongoError as e:
            return {'success': False, 'error': f'Database error: {str(e)}'}
        except Exception as e:
            return {'success': False, 'error': f'Unexpected error: {str(e)}'}
    
    def get_report_by_id(self, report_id):
        """
        Fetch a specific report by ID
        
        Args:
            report_id (str): Report ID
        
        Returns:
            dict: Success status and report data or error message
        """
        try:
            # Validate ObjectId format
            if not ObjectId.is_valid(report_id):
                return {'success': False, 'error': 'Invalid report ID format'}
            
            report = self.collection.find_one({'_id': ObjectId(report_id)})
            
            if not report:
                return {'success': False, 'error': 'Report not found'}
            
            # Convert ObjectId to string
            report['_id'] = str(report['_id'])
            
            # Convert datetime to ISO format
            if 'created_at' in report:
                report['created_at'] = report['created_at'].isoformat()
            if 'updated_at' in report:
                report['updated_at'] = report['updated_at'].isoformat()
            
            return {'success': True, 'report': report}
            
        except PyMongoError as e:
            return {'success': False, 'error': f'Database error: {str(e)}'}
        except Exception as e:
            return {'success': False, 'error': f'Unexpected error: {str(e)}'}
    
    def delete_report(self, report_id):
        """
        Delete a report by ID
        
        Args:
            report_id (str): Report ID
        
        Returns:
            dict: Success status and message
        """
        try:
            # Validate ObjectId format
            if not ObjectId.is_valid(report_id):
                return {'success': False, 'error': 'Invalid report ID format'}
            
            result = self.collection.delete_one({'_id': ObjectId(report_id)})
            
            if result.deleted_count == 0:
                return {'success': False, 'error': 'Report not found'}
            
            return {'success': True, 'message': 'Report deleted successfully'}
            
        except PyMongoError as e:
            return {'success': False, 'error': f'Database error: {str(e)}'}
        except Exception as e:
            return {'success': False, 'error': f'Unexpected error: {str(e)}'}

    def get_stats(self):
        """
        Get application statistics
        """
        try:
            # Total reports
            total_reports = self.collection.count_documents({})
            
            # Resolved reports (assuming resolved reports have a 'resolved' field)
            resolved_reports = self.collection.count_documents({'resolved': True})
            
            # Active users (users who have submitted reports in the last 30 days)
            from datetime import datetime, timedelta
            thirty_days_ago = datetime.utcnow() - timedelta(days=30)
            active_users = self.users_collection.count_documents({
                'last_activity': {'$gte': thirty_days_ago}
            })
            
            return {
                'total_reports': total_reports,
                'resolved_reports': resolved_reports,
                'active_users': active_users
            }
        except Exception as e:
            return {
                'total_reports': 0,
                'resolved_reports': 0,
                'active_users': 0
            }

    def add_comment(self, report_id, comment_data):
        """
        Add a comment to a report
        """
        from uuid import uuid4
        from datetime import datetime
        if not ObjectId.is_valid(report_id):
            return {'success': False, 'error': 'Invalid report ID'}
        comment = {
            'comment_id': str(uuid4()),
            'user_id': comment_data['user_id'],
            'user_name': comment_data.get('user_name', 'Anonymous'),
            'text': comment_data['text'],
            'created_at': datetime.utcnow()
        }
        result = self.collection.update_one(
            {'_id': ObjectId(report_id)},
            {'$push': {'comments': comment}}
        )
        if result.modified_count == 1:
            return {'success': True, 'comment': comment}
        else:
            return {'success': False, 'error': 'Failed to add comment'}

    def get_comments(self, report_id):
        """
        Get all comments for a report
        """
        if not ObjectId.is_valid(report_id):
            return {'success': False, 'error': 'Invalid report ID'}
        report = self.collection.find_one({'_id': ObjectId(report_id)}, {'comments': 1})
        if not report:
            return {'success': False, 'error': 'Report not found'}
        comments = report.get('comments', [])
        # Convert datetime to isoformat
        for c in comments:
            if 'created_at' in c and isinstance(c['created_at'], datetime):
                c['created_at'] = c['created_at'].isoformat()
        return {'success': True, 'comments': comments}

    def delete_comment(self, report_id, comment_id, user_id):
        """
        Delete a comment from a report if the user is the author
        """
        if not ObjectId.is_valid(report_id):
            return {'success': False, 'error': 'Invalid report ID'}
        # Only allow delete if user_id matches
        report = self.collection.find_one({'_id': ObjectId(report_id)}, {'comments': 1})
        if not report:
            return {'success': False, 'error': 'Report not found'}
        comments = report.get('comments', [])
        comment = next((c for c in comments if c['comment_id'] == comment_id), None)
        if not comment:
            return {'success': False, 'error': 'Comment not found'}
        if comment['user_id'] != user_id:
            return {'success': False, 'error': 'Not authorized to delete this comment'}
        result = self.collection.update_one(
            {'_id': ObjectId(report_id)},
            {'$pull': {'comments': {'comment_id': comment_id}}}
        )
        if result.modified_count == 1:
            return {'success': True}
        else:
            return {'success': False, 'error': 'Failed to delete comment'}

    def get_user_comments(self, user_id):
        """
        Get all comments made by a user across all reports
        """
        cursor = self.collection.find({'comments.user_id': user_id}, {'comments': 1, 'title': 1, '_id': 1})
        user_comments = []
        for report in cursor:
            for comment in report.get('comments', []):
                if comment['user_id'] == user_id:
                    c = comment.copy()
                    c['report_id'] = str(report['_id'])
                    c['report_title'] = report.get('title', '')
                    if 'created_at' in c and isinstance(c['created_at'], datetime):
                        c['created_at'] = c['created_at'].isoformat()
                    user_comments.append(c)
        return {'success': True, 'comments': user_comments}
