// DrainMaster Map Manager
class MapManager {
    constructor() {
        this.map = null;
        this.markers = [];
        this.apiBaseUrl = 'http://localhost:5000/api';
        this.defaultCenter = [16.3067, 80.4365]; // Guntur
        this.init();
    }

    async init() {
        await this.initializeMap();
        await this.loadReports();
        this.setupAutoRefresh();
    }

    async initializeMap() {
        const mapContainer = document.getElementById('map');
        
        if (!mapContainer) {
            console.error('Map container not found');
            return;
        }

        try {
            // Try to get user's current location for initial center
            let center = this.defaultCenter;
            
            if (navigator.geolocation) {
                try {
                    const position = await new Promise((resolve, reject) => {
                        navigator.geolocation.getCurrentPosition(resolve, reject, {
                            enableHighAccuracy: true,
                            timeout: 5000,
                            maximumAge: 60000
                        });
                    });
                    
                    center = [position.coords.latitude, position.coords.longitude];
                } catch (error) {
                    console.log('Using default map center');
                }
            }

            // Initialize Leaflet map
            this.map = L.map('map').setView(center, 13);

            // Add OpenStreetMap tiles
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19
            }).addTo(this.map);

            // Add user location marker if available
            if (window.drainMasterApp && window.drainMasterApp.currentLocation) {
                this.addUserLocationMarker();
            }

            console.log('Map initialized successfully');
            
        } catch (error) {
            console.error('Error initializing map:', error);
            this.showMapError('Failed to initialize map');
        }
    }

    addUserLocationMarker() {
        if (!this.map || !window.drainMasterApp.currentLocation) return;

        const { latitude, longitude } = window.drainMasterApp.currentLocation;
        
        const userIcon = L.divIcon({
            className: 'user-location-marker',
            html: '<div style="background-color: #3b82f6; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
            iconSize: [20, 20],
            iconAnchor: [10, 10]
        });

        const userMarker = L.marker([latitude, longitude], { icon: userIcon })
            .addTo(this.map)
            .bindPopup('<b>📍 Your Location</b><br>You are here');

        // Add to markers array for management
        this.markers.push({
            type: 'user',
            marker: userMarker
        });
    }

    async loadReports() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/reports`);
            const result = await response.json();

            if (result.success) {
                this.clearReportMarkers();
                this.addReportMarkers(result.reports);
                this.updateReportsList(result.reports);
            } else {
                console.error('Failed to load reports:', result.error);
                this.showMapError('Failed to load reports');
            }
        } catch (error) {
            console.error('Error loading reports:', error);
            this.showMapError('Network error loading reports');
        }
    }

    clearReportMarkers() {
        // Remove only report markers, keep user location marker
        this.markers = this.markers.filter(item => {
            if (item.type === 'report') {
                this.map.removeLayer(item.marker);
                return false;
            }
            return true;
        });
    }

    addReportMarkers(reports) {
        if (!this.map || !reports) return;

        reports.forEach(report => {
            this.addReportMarker(report);
        });
    }

    addReportMarker(report) {
        if (!this.map || !report.latitude || !report.longitude) return;

        // Create custom icon for drainage issues
        const issueIcon = L.divIcon({
            className: 'drainage-issue-marker',
            html: '<div style="background-color: #ef4444; width: 24px; height: 24px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; font-weight: bold;">🌊</div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        });

        const marker = L.marker([report.latitude, report.longitude], { icon: issueIcon })
            .addTo(this.map)
            .bindPopup(this.createPopupContent(report));

        // Add to markers array
        this.markers.push({
            type: 'report',
            marker: marker,
            report: report
        });
    }

    createPopupContent(report) {
        const date = new Date(report.created_at).toLocaleDateString();
        const time = new Date(report.created_at).toLocaleTimeString();
        
        let content = `
            <div class="popup-content">
                <h3 class="font-semibold text-lg mb-2">🌊 Drainage Issue</h3>
                <p class="text-gray-700 mb-3">${this.escapeHtml(report.description)}</p>
        `;

        if (report.image_url) {
            content += `
                <img src="${report.image_url}" alt="Issue photo" 
                     class="w-full h-32 object-cover rounded-lg mb-3" 
                     style="max-width: 250px;">
            `;
        }

        const upvotes = report.upvotes || 0;
        const isUpvoted = report.upvoted_by && report.upvoted_by.includes(window.drainMasterApp?.currentUser?._id);
        const upvoteClass = isUpvoted ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300';

        content += `
                <div class="text-sm text-gray-600 mb-3">
                    <p><strong>📍 Location:</strong> ${report.latitude.toFixed(6)}, ${report.longitude.toFixed(6)}</p>
                    <p><strong>📅 Reported:</strong> ${date} at ${time}</p>
                </div>
                <div class="flex items-center justify-between">
                    <button onclick="window.mapManager.upvoteReport('${report._id}')" 
                            class="upvote-btn px-3 py-1 rounded-md text-sm font-medium transition-colors ${upvoteClass}">
                        👍 ${upvotes}
                    </button>
                    <span class="text-sm text-gray-500">👤 ${report.user_name || 'Anonymous'}</span>
                </div>
            </div>
        `;

        return content;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    updateReportsList(reports) {
        const reportsList = document.getElementById('reports-list');
        if (!reportsList) return;

        if (reports.length === 0) {
            reportsList.innerHTML = '<p class="text-gray-500 text-center py-4">No reports yet</p>';
            return;
        }

        reportsList.innerHTML = reports.slice(0, 5).map(report => {
            const date = new Date(report.created_at).toLocaleDateString();
            const time = new Date(report.created_at).toLocaleTimeString();
            
            return `
                <div class="bg-gray-50 rounded-lg p-4 border border-gray-200">
                    <div class="flex items-start space-x-3">
                        <div class="text-2xl">🌊</div>
                        <div class="flex-1">
                            <p class="text-sm text-gray-900 font-medium mb-1">
                                ${this.escapeHtml(report.description.substring(0, 100))}${report.description.length > 100 ? '...' : ''}
                            </p>
                            <p class="text-xs text-gray-500">
                                📍 ${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}
                            </p>
                            <p class="text-xs text-gray-500">
                                📅 ${date} at ${time}
                            </p>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    setupAutoRefresh() {
        // Refresh reports every 30 seconds
        setInterval(() => {
            this.loadReports();
        }, 30000);
    }

    showMapError(message) {
        const mapContainer = document.getElementById('map');
        if (mapContainer) {
            mapContainer.innerHTML = `
                <div class="flex items-center justify-center h-full bg-gray-100 rounded-lg">
                    <div class="text-center">
                        <div class="text-4xl mb-2">⚠️</div>
                        <p class="text-gray-600">${message}</p>
                        <button onclick="window.mapManager.loadReports()" 
                                class="mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                            Retry
                        </button>
                    </div>
                </div>
            `;
        }
    }

    // Public method to refresh reports (called from main.js)
    refreshReports() {
        this.loadReports();
    }

    // Method to center map on specific coordinates
    centerOnLocation(latitude, longitude) {
        if (this.map) {
            this.map.setView([latitude, longitude], 15);
        }
    }

    // Method to add a new marker (called when new report is submitted)
    addNewReportMarker(report) {
        this.addReportMarker(report);
        
        // Center map on new report
        this.centerOnLocation(report.latitude, report.longitude);
    }

    // Method to upvote a report
    async upvoteReport(reportId) {
        // Use the same user getter logic as dashboard.js
        const user = (window.auth && typeof window.auth.getCurrentUser === 'function')
            ? window.auth.getCurrentUser()
            : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
        
        if (!user) {
            alert('Please log in to upvote.');
            return;
        }

        try {
            const response = await fetch(`${this.apiBaseUrl}/report/${reportId}/upvote`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    user_id: user._id
                })
            });

            const result = await response.json();
            if (result.success) {
                // Refresh the map to show updated upvotes
                this.loadReports();
                
                // Update profile if it's open
                if (window.drainMasterApp) {
                    window.drainMasterApp.loadUserProfile();
                }
            } else {
                console.error('Upvote failed:', result.error);
            }
        } catch (error) {
            console.error('Error upvoting report:', error);
        }
    }

    // Method to refresh markers based on filters
    refreshMarkers() {
        this.loadReports();
    }
}

// Initialize map when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Wait a bit for the main app to initialize
    setTimeout(() => {
        window.mapManager = new MapManager();
    }, 100);
});
