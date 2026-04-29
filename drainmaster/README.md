# 🌊 DrainMaster - Community Drainage Issue Tracker

A full-stack web application that allows citizens to report and track drainage issues in their community with geotagged photos, interactive maps, and social features.

## 🚀 Features

### Public Dashboard (Main Page)
- **Interactive Map**: View all reported drainage issues on a Leaflet.js map
- **Issue Cards**: Browse recent reports with photos, descriptions, and severity levels
- **Upvoting System**: Support issues by upvoting them
- **Filtering**: Filter issues by severity level (Low, Medium, High, Critical)
- **Statistics**: View total reports, resolved issues, and active users
- **Responsive Design**: Works on desktop, tablet, and mobile devices

### Issue Reporting
- **Photo Upload**: Take or upload photos of drainage issues
- **Geolocation**: Automatic location detection or manual coordinate entry
- **Severity Levels**: Categorize issues by urgency (Low, Medium, High, Critical)
- **Detailed Descriptions**: Provide comprehensive issue information
- **Cloud Storage**: Images stored securely on Cloudinary

### User Authentication
- **Sign Up/Login**: Secure user registration and authentication
- **User Profiles**: View your submitted reports and activity
- **Session Management**: Persistent login sessions

## 🏗️ Architecture

### Frontend
- **HTML5/CSS3**: Modern, responsive design with Tailwind CSS
- **Vanilla JavaScript**: No framework dependencies
- **Leaflet.js**: Interactive mapping
- **Modular Structure**: Separate files for different functionalities

### Backend
- **Flask**: Python web framework
- **MongoDB Atlas**: Cloud database for data storage
- **Cloudinary**: Image upload and storage
- **RESTful API**: Clean, documented endpoints

## 📁 Project Structure

```
drainmaster/
├── backend/
│   ├── app.py                 # Flask application entry point
│   ├── config.py              # Configuration and environment variables
│   ├── requirements.txt       # Python dependencies
│   ├── .env                   # Environment variables (create this)
│   ├── models/
│   │   └── report_model.py    # Database operations
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── report_routes.py   # Report-related API endpoints
│   │   └── auth_routes.py     # Authentication endpoints
│   └── utils/
│       └── cloudinary_upload.py # Image upload utilities
├── frontend/
│   ├── index.html             # Main dashboard page
│   ├── report.html            # Issue reporting page
│   ├── login.html             # Login page
│   ├── signup.html            # Signup page
│   ├── css/
│   │   └── styles.css         # Custom styles
│   ├── js/
│   │   ├── main.js            # Main application logic
│   │   ├── auth.js            # Authentication handling
│   │   └── dashboard.js       # Dashboard functionality
│   └── map/
│       └── map.js             # Map management
├── start-app.py               # Startup script for both servers
└── README.md                  # This file
```

## 🛠️ Setup Instructions

### Prerequisites
- Python 3.7+
- MongoDB Atlas account
- Cloudinary account

### 1. Clone and Setup
```bash
git clone <repository-url>
cd drainmaster
```

### 2. Backend Setup
```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env
# Edit .env with your credentials
```

### 3. Environment Variables
Create a `.env` file in the `backend/` directory:

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/drainmaster
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
SECRET_KEY=your_secret_key_here
```

### 4. Start the Application

#### Option A: Using the startup script (Recommended)
```bash
# From the project root
python start-app.py
```

#### Option B: Manual startup
```bash
# Terminal 1 - Backend
cd backend
python app.py

# Terminal 2 - Frontend
cd frontend
python -m http.server 8000
```

### 5. Access the Application
- **Frontend**: http://localhost:8000
- **Backend API**: http://localhost:5000

## 📱 Usage Guide

### For Citizens
1. **View Issues**: Visit the main page to see all reported drainage issues
2. **Report Issues**: Click "Report Issue" to submit a new problem
3. **Support Issues**: Upvote issues that need attention
4. **Stay Informed**: Track the status of issues in your area

### For Administrators
1. **Monitor Reports**: View all submitted issues on the dashboard
2. **Track Statistics**: Monitor total reports and resolution rates
3. **Manage Users**: View user activity and reports

## 🔧 API Endpoints

### Reports
- `GET /api/reports` - Get all reports
- `POST /api/report` - Submit a new report
- `GET /api/report/<id>` - Get specific report
- `POST /api/report/<id>/upvote` - Upvote a report
- `DELETE /api/report/<id>` - Delete a report

### Authentication
- `POST /api/signup` - User registration
- `POST /api/login` - User login
- `GET /api/profile` - Get user profile
- `PUT /api/profile` - Update user profile

### Statistics
- `GET /api/stats` - Get application statistics

## 🎨 Customization

### Styling
- Modify `frontend/css/styles.css` for custom styles
- Update Tailwind classes in HTML files
- Customize map markers in `frontend/map/map.js`

### Features
- Add new report fields in `backend/models/report_model.py`
- Create new API endpoints in `backend/routes/`
- Extend frontend functionality in `frontend/js/`

## 🚀 Deployment

### Backend (Heroku/ Railway)
1. Set environment variables
2. Deploy Flask app
3. Configure MongoDB Atlas connection

### Frontend (Netlify/ Vercel)
1. Build static files
2. Deploy to CDN
3. Update API URLs

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the API endpoints

## 🔮 Future Enhancements

- [ ] Real-time notifications
- [ ] Mobile app development
- [ ] Advanced filtering and search
- [ ] Issue resolution tracking
- [ ] Municipal integration
- [ ] Analytics dashboard
- [ ] Multi-language support

---

**Built with ❤️ for better communities** 