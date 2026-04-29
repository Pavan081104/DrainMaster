import cloudinary.uploader
import cloudinary.api
from PIL import Image
import io
import os
from datetime import datetime

def upload_image_to_cloudinary(image_file, folder="drainmaster"):
    """
    Upload an image to Cloudinary and return the secure URL
    
    Args:
        image_file: File object from Flask request
        folder (str): Cloudinary folder name
    
    Returns:
        dict: Contains 'url', 'public_id', and 'success' status
    """
    try:
        # Validate file type
        allowed_extensions = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
        if not image_file or '.' not in image_file.filename:
            return {'success': False, 'error': 'Invalid file format'}
        
        file_extension = image_file.filename.rsplit('.', 1)[1].lower()
        if file_extension not in allowed_extensions:
            return {'success': False, 'error': 'File type not allowed'}
        
        # Read and validate image
        image_data = image_file.read()
        if len(image_data) > 16 * 1024 * 1024:  # 16MB limit
            return {'success': False, 'error': 'File too large (max 16MB)'}
        
        # Reset file pointer
        image_file.seek(0)
        
        # Generate unique filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"{folder}/{timestamp}_{image_file.filename}"
        
        # Upload to Cloudinary
        upload_result = cloudinary.uploader.upload(
            image_file,
            folder=folder,
            public_id=timestamp,
            resource_type="image",
            transformation=[
                {'width': 800, 'height': 600, 'crop': 'limit'},
                {'quality': 'auto', 'fetch_format': 'auto'}
            ]
        )
        
        return {
            'success': True,
            'url': upload_result['secure_url'],
            'public_id': upload_result['public_id'],
            'width': upload_result.get('width'),
            'height': upload_result.get('height')
        }
        
    except Exception as e:
        return {'success': False, 'error': str(e)}

def delete_image_from_cloudinary(public_id):
    """
    Delete an image from Cloudinary
    
    Args:
        public_id (str): Cloudinary public ID of the image
    
    Returns:
        dict: Success status
    """
    try:
        result = cloudinary.uploader.destroy(public_id)
        return {'success': True, 'result': result}
    except Exception as e:
        return {'success': False, 'error': str(e)}
