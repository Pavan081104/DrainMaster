// Simple map for report page
class ReportMap {
    constructor() {
        this.map = null;
        this.init();
    }

    init() {
        // Wait for DOM to be ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.initializeMap());
        } else {
            this.initializeMap();
        }
    }

    initializeMap() {
        const mapContainer = document.getElementById('map');
        
        if (!mapContainer) {
            console.log('Map container not found');
            return;
        }

        try {
            // Initialize with a default center (can be updated when location is obtained)
            const defaultCenter = [40.7128, -74.0060]; // New York City
            
            this.map = L.map('map').setView(defaultCenter, 13);

            // Add OpenStreetMap tiles
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19
            }).addTo(this.map);

            console.log('Report map initialized successfully');
            
        } catch (error) {
            console.error('Error initializing report map:', error);
            this.showMapError('Failed to initialize map');
        }
    }

    centerOnLocation(latitude, longitude) {
        if (this.map) {
            this.map.setView([latitude, longitude], 15);
            
            // Add a marker for the current location
            this.map.eachLayer((layer) => {
                if (layer instanceof L.Marker) {
                    this.map.removeLayer(layer);
                }
            });
            
            const userIcon = L.divIcon({
                className: 'user-location-marker',
                html: '<div style="background-color: #3b82f6; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });

            L.marker([latitude, longitude], { icon: userIcon })
                .addTo(this.map)
                .bindPopup('<b>📍 Your Location</b><br>This is where your report will be submitted');
        }
    }

    showMapError(message) {
        const mapContainer = document.getElementById('map');
        if (mapContainer) {
            mapContainer.innerHTML = `
                <div class="flex items-center justify-center h-full bg-gray-100 rounded-lg">
                    <div class="text-center">
                        <div class="text-4xl mb-2">⚠️</div>
                        <p class="text-gray-600">${message}</p>
                    </div>
                </div>
            `;
        }
    }
}

// Initialize report map when DOM is loaded
let reportMap;
document.addEventListener('DOMContentLoaded', () => {
    reportMap = new ReportMap();
}); 