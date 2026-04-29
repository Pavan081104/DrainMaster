import os
from dotenv import load_dotenv
import cloudinary
import cloudinary.uploader
import cloudinary.api
from pymongo import MongoClient

# Load environment variables
load_dotenv()

class Config:
    """Configuration class for the application"""
    
    # MongoDB Configuration
    MONGO_URI = os.getenv('MONGO_URI', 'mongodb://localhost:27017/drainmaster')
    
    # Cloudinary Configuration
    CLOUDINARY_CLOUD_NAME = os.getenv('CLOUDINARY_CLOUD_NAME', 'de87lzddg')
    CLOUDINARY_API_KEY = os.getenv('CLOUDINARY_API_KEY', '613921938961822')
    CLOUDINARY_API_SECRET = os.getenv('CLOUDINARY_API_SECRET', 'ZrA-QX9SnFdU9tv3_QSaHE086oU')
    
    # Flask Configuration
    SECRET_KEY = os.getenv('SECRET_KEY', 'your-secret-key-here')
    DEBUG = True
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB max file size

def init_cloudinary():
    """Initialize Cloudinary configuration"""
    cloudinary.config(
        cloud_name=Config.CLOUDINARY_CLOUD_NAME,
        api_key=Config.CLOUDINARY_API_KEY,
        api_secret=Config.CLOUDINARY_API_SECRET
    )

def init_mongodb():
    """Initialize MongoDB connection"""
    try:
        # URL encode the username and password
        from urllib.parse import quote_plus
        
        # Parse the URI and encode username/password
        uri_parts = Config.MONGO_URI.split('@')
        if len(uri_parts) == 2:
            auth_part = uri_parts[0].replace('mongodb+srv://', '')
            host_part = uri_parts[1]
            
            # Split username and password
            if ':' in auth_part:
                username, password = auth_part.split(':', 1)
                encoded_username = quote_plus(username)
                encoded_password = quote_plus(password)
                encoded_uri = f"mongodb+srv://{encoded_username}:{encoded_password}@{host_part}"
            else:
                encoded_uri = Config.MONGO_URI
        else:
            encoded_uri = Config.MONGO_URI
        
        client = MongoClient(encoded_uri)
        db = client.drainmaster
        # Test the connection
        client.admin.command('ping')
        print("✅ MongoDB connection successful")
        return db
    except Exception as e:
        print(f"❌ MongoDB connection failed: {e}")
        return None
