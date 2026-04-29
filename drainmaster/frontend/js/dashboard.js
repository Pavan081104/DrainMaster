console.log('[DASHBOARD] file version: workspace-edited-2025-10-11');

class Dashboard {
    constructor() {
        this.apiBaseUrl = 'http://localhost:5000/api';
        this.currentPage = 1;
        this.reportsPerPage = 9;
        this.currentFilters = {
            low: true,
            medium: true,
            high: true,
            critical: true
        };
        this.reports = []; // Store reports for view details
        
        this.init();
    }

    init() {
        // Defer stats fetch to avoid racing with index's stats loader
        document.addEventListener('DOMContentLoaded', () => {
            // small delay to let index.html's loader run first
            setTimeout(() => {
                if (window.statsLoaded) {
                    console.log('[DASHBOARD] Stats already loaded, skipping fetch');
                    return;
                }
                console.log('[DASHBOARD] Fetching stats after delay');
                fetch('http://localhost:5000/api/stats')
                    .then(res => res.json())
                    .then(data => {
                        if (data && data.success && data.stats) {
                            const s = data.stats;
                            const tr = document.getElementById('total-reports');
                            const rr = document.getElementById('resolved-reports');
                            if (tr) tr.textContent = s.total_reports ?? '0';
                            if (rr) rr.textContent = s.resolved_reports ?? '0';
                            // IMPORTANT: Do NOT overwrite #active-users because it's intentionally hard-coded
                            window.statsLoaded = true;
                        }
                    })
                    .catch(err => console.error('[DASHBOARD] Failed to fetch stats', err));
            }, 250);
        });
        
        this.loadRecentReports();
        this.setupEventListeners();
        
        // Check for URL parameters to open specific report
        this.checkUrlParameters();
    }

    checkUrlParameters() {
        const urlParams = new URLSearchParams(window.location.search);
        const reportId = urlParams.get('report');
        const showMap = urlParams.get('map') === 'true';
        
        if (reportId) {
            // Wait a bit for reports to load, then open the modal
            setTimeout(() => {
                this.viewReportDetails(reportId);
                
                // If map parameter is true, also center the map on the report
                if (showMap) {
                    // Wait a bit more for the modal to open and get report data
                    setTimeout(async () => {
                        try {
                            const response = await fetch(`${this.apiBaseUrl}/report/${reportId}`);
                            const data = await response.json();
                            if (data.success) {
                                const report = data.report;
                                this.viewOnMap(reportId, report.latitude, report.longitude);
                            }
                        } catch (error) {
                            console.error('Error centering map on report:', error);
                        }
                    }, 500);
                }
            }, 1000);
        }
    }

    setupEventListeners() {
        // Filter checkboxes
        document.getElementById('filter-low').addEventListener('change', (e) => {
            this.currentFilters.low = e.target.checked;
        });
        document.getElementById('filter-medium').addEventListener('change', (e) => {
            this.currentFilters.medium = e.target.checked;
        });
        document.getElementById('filter-high').addEventListener('change', (e) => {
            this.currentFilters.high = e.target.checked;
        });
        document.getElementById('filter-critical').addEventListener('change', (e) => {
            this.currentFilters.critical = e.target.checked;
        });

        // Apply filters button
        const filterSection = document.querySelector('.bg-gray-50.p-4.rounded-lg.mb-6');
        if (filterSection) {
            const applyFiltersBtn = filterSection.querySelector('button');
            if (applyFiltersBtn) {
                applyFiltersBtn.addEventListener('click', () => this.refreshMarkers());
            }
        }

        // Load more button
        const loadMoreBtn = document.getElementById('load-more-btn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => this.loadMoreReports());
        }
    }

    async loadRecentReports() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/reports?page=${this.currentPage}&limit=${this.reportsPerPage}`);
            const data = await response.json();
            
            if (data.success) {
                this.displayReports(data.reports);
            }
        } catch (error) {
            console.error('Error loading reports:', error);
        }
    }

    displayReports(reports) {
        const container = document.getElementById('recent-reports');
        
        if (this.currentPage === 1) {
            container.innerHTML = '';
            this.reports = []; // Reset reports array
        }

        // Store reports for view details
        this.reports = this.reports.concat(reports);

        reports.forEach(report => {
            const reportCard = this.createReportCard(report);
            container.appendChild(reportCard);
        });

        // Hide load more button if no more reports
        const loadMoreBtn = document.getElementById('load-more-btn');
        if (reports.length < this.reportsPerPage) {
            loadMoreBtn.style.display = 'none';
        } else {
            loadMoreBtn.style.display = 'block';
        }
    }

    createReportCard(report) {
        const card = document.createElement('div');
        card.className = 'bg-white rounded-lg shadow-lg overflow-hidden';
        
        const severityColors = {
            low: 'bg-green-100 text-green-800',
            medium: 'bg-yellow-100 text-yellow-800',
            high: 'bg-orange-100 text-orange-800',
            critical: 'bg-red-100 text-red-800'
        };

        const severityColor = severityColors[report.severity] || 'bg-gray-100 text-gray-800';

        // Use latitude/longitude if location/coordinates is missing
        const lat = report.location?.coordinates?.[1] ?? report.latitude;
        const lng = report.location?.coordinates?.[0] ?? report.longitude;

        card.innerHTML = `
            <div class="p-6">
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-lg font-semibold text-gray-900">${report.title}</h3>
                    <span class="px-2 py-1 text-xs font-medium rounded-full ${severityColor}">
                        ${report.severity ? report.severity.charAt(0).toUpperCase() + report.severity.slice(1) : ''}
                    </span>
                </div>
                
                <p class="text-gray-600 mb-4 line-clamp-3">${report.description}</p>
                
                ${report.image_url ? `
                    <div class="mb-4">
                        <img src="${report.image_url}" alt="Issue photo" class="w-full h-32 object-cover rounded-lg">
                    </div>
                ` : ''}
                
                <div class="flex justify-between items-center text-sm text-gray-500 mb-4">
                    <span>📍 ${lat !== undefined && lng !== undefined ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'N/A'}</span>
                    <span>📅 ${report.created_at ? new Date(report.created_at).toLocaleDateString() : ''}</span>
                </div>
                
                <div class="flex justify-between items-center">
                    <div class="flex items-center space-x-4">
                        <button onclick="dashboard.upvoteReport('${report._id}')" 
                                class="flex items-center space-x-1 text-gray-600 hover:text-blue-600 transition-colors">
                            <span>👍</span>
                            <span id="upvotes-${report._id}">${report.upvotes || 0}</span>
                        </button>
                        <span class="text-gray-400">|</span>
                        <span class="text-gray-600">👤 ${report.user_name || 'Anonymous'}</span>
                    </div>
                    <button onclick="dashboard.viewReportDetails('${report._id}')" 
                            class="text-blue-500 hover:text-blue-700 text-sm font-medium">
                        View Details
                    </button>
                </div>
            </div>
        `;
        
        return card;
    }

    async upvoteReport(reportId) {
        // Use the same user getter logic as main.js/auth.js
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
                body: JSON.stringify({ user_id: user._id })
            });
            
            const data = await response.json();
            
            if (data.success) {
                const upvoteElement = document.getElementById(`upvotes-${reportId}`);
                if (upvoteElement) {
                    upvoteElement.textContent = data.upvotes;
                }
            } else {
                console.error('Error upvoting report:', data.message);
            }
        } catch (error) {
            console.error('Error upvoting report:', error);
        }
    }

    async viewReportDetails(reportId) {
        // Find report in current reports array
        let report = this.reports.find(r => r._id === reportId);
        
        // If not found, fetch it from the API
        if (!report) {
            try {
                const response = await fetch(`${this.apiBaseUrl}/report/${reportId}`);
                const data = await response.json();
                if (data.success) {
                    report = data.report;
                } else {
                    alert('Report not found');
                    return;
                }
            } catch (error) {
                console.error('Error fetching report:', error);
                alert('Error loading report details');
                return;
            }
        }
        
        // Fetch comments
        let comments = [];
        try {
            const res = await fetch(`${this.apiBaseUrl}/report/${reportId}/comments`);
            const data = await res.json();
            if (data.success) comments = data.comments;
        } catch (e) { comments = []; }
        
        // Get current user
        const user = (window.auth && typeof window.auth.getCurrentUser === 'function')
            ? window.auth.getCurrentUser()
            : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
        
        // Create and show modal
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                <div class="flex justify-between items-start mb-4">
                    <h2 class="text-xl font-bold text-gray-900">${report.title}</h2>
                    <button onclick="this.closest('.fixed').remove()" class="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
                </div>
                <div class="mb-4">
                    <span class="px-3 py-1 text-sm font-medium rounded-full ${
                        report.severity === 'low' ? 'bg-green-100 text-green-800' :
                        report.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        report.severity === 'high' ? 'bg-orange-100 text-orange-800' :
                        'bg-red-100 text-red-800'
                    }">
                        ${report.severity ? report.severity.charAt(0).toUpperCase() + report.severity.slice(1) : ''}
                    </span>
                </div>
                <p class="text-gray-700 mb-4">${report.description}</p>
                ${report.image_url ? `
                    <div class="mb-4">
                        <img src="${report.image_url}" alt="Issue photo" class="w-full h-64 object-cover rounded-lg">
                    </div>
                ` : ''}
                <div class="grid grid-cols-2 gap-4 text-sm text-gray-600 mb-4">
                    <div><strong>📍 Location:</strong><br>${report.latitude?.toFixed(6)}, ${report.longitude?.toFixed(6)}</div>
                    <div><strong>📅 Reported:</strong><br>${report.created_at ? new Date(report.created_at).toLocaleString() : 'N/A'}</div>
                    <div><strong>🛠️ Assigned:</strong><br>${report.resolver_name || 'Unassigned'}</div>
                    <div><strong>📌 Status:</strong><br>${report.status ? report.status.charAt(0).toUpperCase() + report.status.slice(1) : 'Open'}</div>
                </div>
                <div class="mb-6">
                    <h3 class="text-lg font-semibold mb-2">Comments</h3>
                    <div id="comments-list" class="space-y-4 mb-2">
                        ${comments.length === 0 ? '<div class="text-gray-400">No comments yet.</div>' : comments.map(c => `
                            <div class="bg-gray-50 rounded-lg p-3 flex justify-between items-start">
                                <div>
                                    <div class="font-medium text-gray-800">${c.user_name || 'Anonymous'}</div>
                                    <div class="text-gray-700">${c.text}</div>
                                    <div class="text-xs text-gray-400 mt-1">${c.created_at ? new Date(c.created_at).toLocaleString() : ''}</div>
                                </div>
                                ${(user && c.user_id === user._id) ? `<button class="text-red-500 text-xs ml-4 delete-comment-btn" data-comment-id="${c.comment_id}">Delete</button>` : ''}
                            </div>
                        `).join('')}
                    </div>
                    ${user ? `
                    <form id="add-comment-form" class="flex gap-2 mt-2">
                        <input type="text" id="comment-input" class="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Add a comment..." required maxlength="300">
                        <button type="submit" class="bg-blue-500 hover:bg-blue-700 text-white px-4 py-2 rounded-lg">Post</button>
                    </form>
                    ` : '<div class="text-gray-500 text-sm">Log in to comment.</div>'}
                </div>
                <div class="flex flex-row gap-2 justify-end mt-4">
                    <button onclick="this.closest('.fixed').remove()" class="px-4 py-2 text-gray-600 hover:text-gray-800 min-w-[90px]">Close</button>
                    <button onclick="dashboard.viewOnMap('${report._id}', ${report.latitude}, ${report.longitude}); this.closest('.fixed').remove()" class="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 min-w-[110px]">🗺️ View on Map</button>
                    <button onclick="dashboard.upvoteReport('${report._id}'); this.closest('.fixed').remove()" class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 min-w-[90px]">👍 Upvote</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Add comment submit handler
        if (user) {
            const form = modal.querySelector('#add-comment-form');
            if (form) {
                form.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const input = modal.querySelector('#comment-input');
                    const text = input.value.trim();
                    if (!text) return;
                    form.querySelector('button[type="submit"]').disabled = true;
                    try {
                        const res = await fetch(`${this.apiBaseUrl}/report/${reportId}/comment`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ user_id: user._id, user_name: user.username || user.name, text })
                        });
                        const data = await res.json();
                        if (data.success) {
                            // Add new comment to list
                            const clist = modal.querySelector('#comments-list');
                            clist.innerHTML += `
                                <div class="bg-gray-50 rounded-lg p-3 flex justify-between items-start">
                                    <div>
                                        <div class="font-medium text-gray-800">${user.username || user.name}</div>
                                        <div class="text-gray-700">${text}</div>
                                        <div class="text-xs text-gray-400 mt-1">${new Date().toLocaleString()}</div>
                                    </div>
                                    <button class="text-red-500 text-xs ml-4 delete-comment-btn" data-comment-id="${data.comment.comment_id}">Delete</button>
                                </div>
                            `;
                            input.value = '';
                        }
                    } finally {
                        form.querySelector('button[type="submit"]').disabled = false;
                    }
                });
            }
        }
        
        // Add delete comment handlers
        modal.querySelectorAll('.delete-comment-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const commentId = btn.getAttribute('data-comment-id');
                btn.disabled = true;
                try {
                    const res = await fetch(`${this.apiBaseUrl}/report/${reportId}/comment/${commentId}`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ user_id: user._id })
                    });
                    const data = await res.json();
                    if (data.success) {
                        btn.closest('.bg-gray-50').remove();
                    }
                } finally {
                    btn.disabled = false;
                }
            });
        });
        
        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    refreshMarkers() {
        // This will be handled by the map manager
        if (window.mapManager) {
            window.mapManager.refreshMarkers();
        }
    }

    loadMoreReports() {
        this.currentPage++;
        this.loadRecentReports();
    }

    viewOnMap(reportId, latitude, longitude) {
        // Wait for map to be ready
        if (!(window.mapManager && window.mapManager.map)) {
            setTimeout(() => this.viewOnMap(reportId, latitude, longitude), 300);
            return;
        }
        const map = window.mapManager.map;
        map.setView([latitude, longitude], 16);
        
        // Scroll to the map section
        const mapSection = document.getElementById('map');
        if (mapSection) {
            mapSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        
        // Highlight the marker if it exists, otherwise create a temporary marker
        if (window.mapManager.markers && window.mapManager.markers[reportId]) {
            const marker = window.mapManager.markers[reportId];
            marker.setZIndexOffset(1000);
            marker.getElement()?.classList.add('highlight-marker');
            setTimeout(() => {
                marker.getElement()?.classList.remove('highlight-marker');
            }, 3000);
        } else {
            // Create a temporary marker
            if (!this._tempMarker) {
                this._tempMarker = L.marker([latitude, longitude], {zIndexOffset: 1000}).addTo(map);
                this._tempMarker._icon.classList.add('highlight-marker');
                setTimeout(() => {
                    if (this._tempMarker) {
                        map.removeLayer(this._tempMarker);
                        this._tempMarker = null;
                    }
                }, 3000);
            }
        }
    }
}

// Suppress dashboard stats fetching to avoid duplicate /api/stats requests
(function suppressDashboardStats() {
    try {
        // If a loadStats function exists later, ensure this no-op takes precedence
        window.loadStats = function() {
            console.log('[DASHBOARD] loadStats suppressed by main; no network call will be made');
            return Promise.resolve({ success: true, stats: { total_reports: null, resolved_reports: null, active_users: null } });
        };
        // Also provide a named fallback used by some modules
        window.dashboardFetchStats = window.dashboardFetchStats || function() {
            console.log('[DASHBOARD] dashboardFetchStats suppressed');
            return Promise.resolve({ success: true, stats: { total_reports: null, resolved_reports: null, active_users: null } });
        };
    } catch (e) {
        console.warn('[DASHBOARD] Failed to install stats suppression:', e);
    }
})();

// Dashboard specific code
// Stats are now loaded centrally by main.js. Dashboard will not fetch /api/stats to avoid duplicates.

(function() {
    console.log('[DASHBOARD] Initialized (stats loading handled by main.js)');
    // Initialize dashboard when DOM is loaded
    let dashboard;
    document.addEventListener('DOMContentLoaded', () => {
        dashboard = new Dashboard();
        window.dashboard = dashboard; // Make it globally accessible
    });
})();