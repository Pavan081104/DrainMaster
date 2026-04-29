// DrainMaster Main JavaScript
class DrainMasterApp {
    constructor() {
        this.apiBaseUrl = 'http://localhost:5000/api';
        this.currentLocation = null;
        this.reportsPage = 1;
        this.reportsPerPage = 10;
        // Use the same logic as auth.js to get the current user
        this.currentUser = (window.auth && typeof window.auth.getCurrentUser === 'function')
            ? window.auth.getCurrentUser()
            : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
        this.init();
        // Delegated event handler for profile button
        document.addEventListener('click', (e) => {
            if (e.target && e.target.id === 'profile-btn') {
                this.showProfileModal();
            }
        });
    }

    init() {
        this.setupEventListeners();
        this.setupImagePreview();
        this.setupDragAndDrop();
        this.getCurrentLocation();
        // Always update currentUser in case login state changes
        this.currentUser = (window.auth && typeof window.auth.getCurrentUser === 'function')
            ? window.auth.getCurrentUser()
            : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
        this.checkAuthStatus();
    }

    attachProfileBtnHandler() {
        const profileBtn = document.getElementById('profile-btn');
        if (profileBtn) {
            profileBtn.onclick = () => this.showProfileModal();
        }
    }

    setupEventListeners() {
        // Form submission
        const form = document.getElementById('reportForm');
        if (form) {
            form.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }

        // Get location button
        const getLocationBtn = document.getElementById('getLocationBtn');
        if (getLocationBtn) {
            getLocationBtn.addEventListener('click', () => this.getCurrentLocation());
        }

        // Use location button (for setting coordinates)
        const useLocationBtn = document.getElementById('use-location-btn');
        if (useLocationBtn) {
            useLocationBtn.addEventListener('click', () => this.useCurrentLocation());
        }

        // Image input change
        const imageInput = document.getElementById('photo');
        if (imageInput) {
            imageInput.addEventListener('change', (e) => this.handleImageSelect(e));
        }

        // Profile button
        const profileBtn = document.getElementById('profile-btn');
        if (profileBtn) {
            profileBtn.addEventListener('click', () => this.showProfileModal());
        }
        // Close profile modal
        const closeProfileBtn = document.getElementById('close-profile-modal');
        if (closeProfileBtn) {
            closeProfileBtn.addEventListener('click', () => this.hideProfileModal());
        }

        // Logout button
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }
        this.attachProfileBtnHandler();
    }

    setupImagePreview() {
        const imageInput = document.getElementById('photo');
        const previewContainer = document.getElementById('image-preview');
        const previewImg = document.getElementById('preview-img');

        if (!imageInput) return;
        imageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    if (previewImg) {
                        previewImg.src = e.target.result;
                        if (previewContainer) previewContainer.classList.remove('hidden');
                    }
                };
                reader.readAsDataURL(file);
            } else {
                if (previewContainer) previewContainer.classList.add('hidden');
            }
        });
    }

    setupDragAndDrop() {
        const dropZone = document.querySelector('.border-dashed');
        const imageInput = document.getElementById('photo');
        if (!dropZone || !imageInput) return;

        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            });
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            dropZone.addEventListener(eventName, () => {
                dropZone.classList.add('drag-over');
            });
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, () => {
                dropZone.classList.remove('drag-over');
            });
        });

        dropZone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                imageInput.files = files;
                this.handleImageSelect({ target: imageInput });
            }
        });
    }

    handleImageSelect(e) {
        const file = e.target.files[0];
        if (file) {
            // Validate file type
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
            if (!allowedTypes.includes(file.type)) {
                this.showAlert('Please select a valid image file (JPG, PNG, GIF, WebP)', 'error');
                e.target.value = '';
                return;
            }

            // Validate file size (16MB)
            if (file.size > 16 * 1024 * 1024) {
                this.showAlert('Image file size must be less than 16MB', 'error');
                e.target.value = '';
                return;
            }

            // Show preview
            const reader = new FileReader();
            reader.onload = (e) => {
                const previewImg = document.getElementById('preview-img');
                previewImg.src = e.target.result;
                document.getElementById('image-preview').classList.remove('hidden');
            };
            reader.readAsDataURL(file);
        }
    }

    async getCurrentLocation() {
        const locationDisplay = document.getElementById('location-display');
        
        if (!navigator.geolocation) {
            if (locationDisplay) locationDisplay.textContent = '📍 Geolocation not supported';
            return;
        }

        try {
            if (locationDisplay) locationDisplay.textContent = '📍 Getting location...';
            
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 60000
                });
            });

            this.currentLocation = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            if (locationDisplay) locationDisplay.textContent = `📍 ${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`;
            this.showAlert('Location obtained successfully!', 'success');
            
            // Initialize map if it exists
            if (window.mapManager) {
                window.mapManager.centerOnLocation(position.coords.latitude, position.coords.longitude);
            } else if (window.reportMap) {
                window.reportMap.centerOnLocation(position.coords.latitude, position.coords.longitude);
            }
            
        } catch (error) {
            console.error('Geolocation error:', error);
            let errorMessage = '📍 Location access denied';
            
            switch (error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage = '📍 Location permission denied';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage = '📍 Location unavailable';
                    break;
                case error.TIMEOUT:
                    errorMessage = '📍 Location request timeout';
                    break;
            }
            
            if (locationDisplay) locationDisplay.textContent = errorMessage;
            this.showAlert('Unable to get your location. Please enter coordinates manually.', 'warning');
        }
    }

    useCurrentLocation() {
        if (!this.currentLocation) {
            this.showAlert('Location not available. Please allow location access or enter coordinates manually.', 'warning');
            return;
        }

        // Update the location display
        const locationDisplay = document.getElementById('location-display');
        if (locationDisplay) {
            locationDisplay.textContent = `📍 ${this.currentLocation.latitude.toFixed(6)}, ${this.currentLocation.longitude.toFixed(6)}`;
        }
        
        this.showAlert('Location coordinates set!', 'success');
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        const form = e.target;
        const submitBtn = form.querySelector('button[type="submit"]');
        const submitStatus = document.getElementById('submitStatus');
        const loadingMessage = document.getElementById('loadingMessage');
        const successMessage = document.getElementById('successMessage');
        const errorMessage = document.getElementById('errorMessage');

        // Always update currentUser before submit
        this.currentUser = (window.auth && typeof window.auth.getCurrentUser === 'function')
            ? window.auth.getCurrentUser()
            : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
        if (!this.currentUser) {
            // Save form data to localStorage for later submission
            const formDataObj = {};
            new FormData(form).forEach((value, key) => { formDataObj[key] = value; });
            if (this.currentLocation) {
                formDataObj.latitude = this.currentLocation.latitude;
                formDataObj.longitude = this.currentLocation.longitude;
            }
            localStorage.setItem('pending_report', JSON.stringify(formDataObj));
            this.showAlert('Please log in or sign up to submit your report.', 'warning');
            if (window.auth && typeof window.auth.showLoginModal === 'function') {
                window.auth.showLoginModal();
            }
            return;
        }

        // Validate form
        if (!this.validateForm(form)) {
            return;
        }

        // Show loading state
        submitBtn.disabled = true;
        submitStatus.classList.remove('hidden');
        loadingMessage.classList.remove('hidden');
        successMessage.classList.add('hidden');
        errorMessage.classList.add('hidden');

        try {
            const formData = new FormData(form);
            
            // Add user ID to form data
            formData.append('latitude', this.currentLocation.latitude);
            formData.append('longitude', this.currentLocation.longitude);
            formData.append('user_id', this.currentUser._id);
            
            console.log('Submitting report to:', `${this.apiBaseUrl}/report`);
            console.log('User ID:', this.currentUser._id);
            
            const response = await fetch(`${this.apiBaseUrl}/report`, {
                method: 'POST',
                body: formData
            });
            
            console.log('Report submission response status:', response.status);

            const result = await response.json();

            if (result.success) {
                loadingMessage.classList.add('hidden');
                successMessage.classList.remove('hidden');
                form.reset();
                document.getElementById('location-display').textContent = 'Click "Get My Location" to set coordinates';
                this.currentLocation = null;
                // Refresh map markers
                if (window.mapManager) {
                    window.mapManager.loadReports();
                }
                // Refresh dashboard recent reports
                if (window.dashboard) {
                    window.dashboard.currentPage = 1;
                    window.dashboard.loadRecentReports();
                }
            } else {
                loadingMessage.classList.add('hidden');
                errorMessage.classList.remove('hidden');
                document.getElementById('errorText').textContent = result.error;
            }

        } catch (error) {
            console.error('Submission error:', error);
            loadingMessage.classList.add('hidden');
            errorMessage.classList.remove('hidden');
            document.getElementById('errorText').textContent = 'Network error. Please try again.';
        } finally {
            // Reset button state
            submitBtn.disabled = false;
        }
    }

    validateForm(form) {
        const title = form.querySelector('#title').value.trim();
        const description = form.querySelector('#description').value.trim();
        const severity = form.querySelector('#severity').value;

        if (!title) {
            this.showAlert('Please enter a title', 'error');
            return false;
        }

        if (!description) {
            this.showAlert('Please enter a description', 'error');
            return false;
        }

        if (!severity) {
            this.showAlert('Please select a severity level', 'error');
            return false;
        }

        if (!this.currentLocation) {
            this.showAlert('Please get your location first by clicking "Get My Location"', 'error');
            return false;
        }

        return true;
    }

    showAlert(message, type = 'info') {
        const alertContainer = document.getElementById('alert-container');
        
        const alertDiv = document.createElement('div');
        alertDiv.className = `p-4 rounded-md mb-4 transition-all duration-300 ${
            type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' :
            type === 'error' ? 'bg-red-50 text-red-800 border border-red-200' :
            type === 'warning' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' :
            'bg-blue-50 text-blue-800 border border-blue-200'
        }`;

        const icon = type === 'success' ? '✅' : 
                    type === 'error' ? '❌' : 
                    type === 'warning' ? '⚠️' : 'ℹ️';

        alertDiv.innerHTML = `
            <div class="flex items-center">
                <span class="mr-2">${icon}</span>
                <span>${message}</span>
                <button class="ml-auto text-gray-400 hover:text-gray-600" onclick="this.parentElement.parentElement.remove()">
                    ✕
                </button>
            </div>
        `;

        alertContainer.appendChild(alertDiv);

        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (alertDiv.parentElement) {
                alertDiv.remove();
            }
        }, 5000);
    }

    async loadReports(page = 1) {
        try {
            const response = await fetch(`${this.apiBaseUrl}/reports?page=${page}&limit=${this.reportsPerPage}`);
            const result = await response.json();
            if (result.success) {
                // If page > 1, append; else replace
                if (page > 1) {
                    this.appendReports(result.reports);
                } else {
                    this.renderReports(result.reports);
                }
                this.reportsPage = page;
                return result.reports;
            } else {
                console.error('Failed to load reports:', result.error);
                return [];
            }
        } catch (error) {
            console.error('Error loading reports:', error);
            return [];
        }
    }

    // Render reports (replace list)
    renderReports(reports) {
        const container = document.getElementById('reports-list');
        if (!container) return;
        container.innerHTML = '';
        reports.forEach(report => {
            container.appendChild(this.createReportCard(report));
        });
    }

    // Append reports (for "Load More")
    appendReports(reports) {
        const container = document.getElementById('reports-list');
        if (!container) return;
        reports.forEach(report => {
            container.appendChild(this.createReportCard(report));
        });
    }

    // Helper to create report card DOM
    createReportCard(report) {
        const card = document.createElement('div');
        card.className = 'bg-gray-50 rounded-lg p-4 border mb-3';
        card.innerHTML = `
            <div class="font-bold text-lg">${this.escapeHtml(report.title || '')}</div>
            <div class="text-gray-600">${this.escapeHtml(report.description || '')}</div>
            <div class="text-xs text-gray-400 mt-1">${report.created_at ? new Date(report.created_at).toLocaleString() : ''}</div>
        `;
        return card;
    }

    checkAuthStatus() {
        // Check if user is authenticated
        const user = AuthManager.getCurrentUser();
        if (user) {
            this.currentUser = user;
            this.showAuthenticatedUI();
        } else {
            this.showUnauthenticatedUI();
        }
    }

    showAuthenticatedUI() {
        const authButtons = document.getElementById('auth-buttons');
        const userInfo = document.getElementById('user-info');
        const usernameDisplay = document.getElementById('username-display');

        if (authButtons) authButtons.classList.add('hidden');
        if (userInfo) userInfo.classList.remove('hidden');
        if (usernameDisplay) usernameDisplay.textContent = `Welcome, ${this.currentUser.username}!`;
        this.attachProfileBtnHandler();
    }

    showUnauthenticatedUI() {
        const authButtons = document.getElementById('auth-buttons');
        const userInfo = document.getElementById('user-info');

        if (authButtons) authButtons.classList.remove('hidden');
        if (userInfo) userInfo.classList.add('hidden');
    }

    logout() {
        AuthManager.logout();
    }

    async showProfileModal() {
        console.log('showProfileModal called');
        const modal = document.getElementById('profileModal');
        const content = document.getElementById('profile-content');
        if (!modal || !content) {
            console.log('Modal or content not found');
            return;
        }
        // Get current user
        const user = (window.auth && typeof window.auth.getCurrentUser === 'function')
            ? window.auth.getCurrentUser()
            : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
        if (!user) {
            console.log('No user found');
            return;
        }
        // Fetch profile data
        let profile = null;
        try {
            const res = await fetch(`${this.apiBaseUrl}/user/${user._id}/profile`);
            const data = await res.json();
            if (data.success) profile = data;
        } catch (e) { 
            profile = null; 
            console.error('Error fetching profile:', e);
        }
        if (!profile) {
            content.innerHTML = '<div class="text-red-500">Failed to load profile.</div>';
            modal.classList.remove('hidden');
            console.log('Modal should now be visible (error case)');
            return;
        }
        // Render profile
        content.innerHTML = `
            <div class="mb-6">
                <h2 class="text-2xl font-bold mb-2">${profile.user.username || profile.user.name}</h2>
                <div class="text-gray-600 mb-1">${profile.user.email || ''}</div>
                <div class="text-gray-500 text-sm">Joined: ${profile.user.created_at ? new Date(profile.user.created_at).toLocaleDateString() : ''}</div>
            </div>
            <div class="mb-6">
                <h3 class="text-lg font-semibold mb-2">Your Reports</h3>
                <div class="space-y-3">
                    ${profile.reports.length === 0 ? '<div class="text-gray-400">No reports yet.</div>' : profile.reports.map(r => `
                        <div class="bg-gray-50 rounded-lg p-3 flex flex-col md:flex-row md:items-center md:justify-between">
                            <div>
                                <div class="font-medium text-gray-800">${r.title}</div>
                                <div class="text-gray-600 text-sm">${r.description.substring(0, 80)}${r.description.length > 80 ? '...' : ''}</div>
                                <div class="text-xs text-gray-400 mt-1">${r.created_at ? new Date(r.created_at).toLocaleString() : ''}</div>
                                <div class="text-xs text-gray-500 mt-1">👍 ${r.upvotes || 0} | 💬 ${(r.comments ? r.comments.length : 0)}</div>
                            </div>
                            <div class="flex items-center mt-2 md:mt-0 md:ml-4">
                                <button class="delete-report-btn text-red-500 text-xs px-3 py-1 rounded hover:bg-red-100" data-report-id="${r._id}">Delete</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div class="mb-6">
                <h3 class="text-lg font-semibold mb-2">Your Comments</h3>
                <div class="space-y-3">
                    ${profile.comments.length === 0 ? '<div class="text-gray-400">No comments yet.</div>' : profile.comments.map(c => `
                        <div class="bg-gray-50 rounded-lg p-3 flex flex-col md:flex-row md:items-center md:justify-between">
                            <div>
                                <div class="text-gray-800">${c.text}</div>
                                <div class="text-xs text-gray-400 mt-1">${c.created_at ? new Date(c.created_at).toLocaleString() : ''}</div>
                                <div class="text-xs text-gray-500 mt-1">On: <span class="font-medium">${c.report_title || ''}</span></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div class="mb-6">
                <h3 class="text-lg font-semibold mb-2">Total Upvotes on Your Reports</h3>
                <div class="text-2xl font-bold text-blue-600">${profile.upvotes || 0}</div>
            </div>
        `;
        // Add delete report handlers
        content.querySelectorAll('.delete-report-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const reportId = btn.getAttribute('data-report-id');
                btn.disabled = true;
                try {
                    const res = await fetch(`${this.apiBaseUrl}/report/${reportId}`, { method: 'DELETE' });
                    const data = await res.json();
                    if (data.success) {
                        btn.closest('.bg-gray-50').remove();
                    }
                } finally {
                    btn.disabled = false;
                }
            });
        });
        modal.classList.remove('hidden');
        console.log('Modal should now be visible');
    }

    hideProfileModal() {
        const modal = document.getElementById('profileModal');
        if (modal) modal.classList.add('hidden');
    }

    async loadUserProfile() {
        if (!this.currentUser) return;

        try {
            // Load user reports
            const response = await fetch(`${this.apiBaseUrl}/user/${this.currentUser._id}/reports`);
            const result = await response.json();

            if (result.success) {
                this.updateProfileStats(result.reports);
                this.updateUserReportsList(result.reports);
            }
        } catch (error) {
            console.error('Failed to load profile:', error);
        }
    }

    updateProfileStats(reports) {
        document.getElementById('user-reports-count').textContent = reports.length;
        
        // Calculate upvotes given
        let upvotesGiven = 0;
        reports.forEach(report => {
            if (report.upvoted_by && report.upvoted_by.includes(this.currentUser._id)) {
                upvotesGiven++;
            }
        });
        document.getElementById('user-upvotes-given').textContent = upvotesGiven;
    }

    updateUserReportsList(reports) {
        const container = document.getElementById('user-reports-list');
        
        if (reports.length === 0) {
            container.innerHTML = '<p class="text-gray-500 text-center py-4">No reports yet</p>';
            return;
        }

        container.innerHTML = reports.map(report => {
            const date = new Date(report.created_at).toLocaleDateString();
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
                                📅 ${date}
                            </p>
                            <div class="flex items-center space-x-2 mt-2">
                                <span class="text-xs text-gray-600">👍 ${report.upvotes || 0}</span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Add this method to DrainMasterApp
    submitPendingReport() {
        const pending = localStorage.getItem('pending_report');
        if (!pending) return;
        const formDataObj = JSON.parse(pending);
        // Find the report form
        const form = document.getElementById('reportForm');
        if (!form) return;
        // Fill form fields
        Object.keys(formDataObj).forEach(key => {
            if (form[key]) {
                form[key].value = formDataObj[key];
            }
        });
        // Set location if available
        if (formDataObj.latitude && formDataObj.longitude) {
            this.currentLocation = {
                latitude: parseFloat(formDataObj.latitude),
                longitude: parseFloat(formDataObj.longitude)
            };
            const locationDisplay = document.getElementById('location-display');
            if (locationDisplay) {
                locationDisplay.textContent = `📍 ${this.currentLocation.latitude.toFixed(6)}, ${this.currentLocation.longitude.toFixed(6)}`;
            }
        }
        // Remove pending report from localStorage
        localStorage.removeItem('pending_report');
        // Submit the form
        form.querySelector('button[type="submit"]').click();
    }
}

// Simple toast notification
function showToast(message) {
    let toast = document.getElementById('global-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'global-toast';
        toast.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:9999;max-width:320px;transition:opacity 0.4s ease,transform 0.4s ease;opacity:0;transform:translateY(10px);';
        toast.className = 'bg-white border p-4 rounded shadow-lg';
        document.body.appendChild(toast);
    }
    toast.innerHTML = `<div style="display:flex;gap:8px;align-items:center"><div style="flex:1">${message}</div><button id=\"global-toast-close\" style=\"background:none;border:none;cursor:pointer;font-weight:bold;margin-left:8px">✕</button></div>`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
    const closeBtn = document.getElementById('global-toast-close');
    if closeBtn) closeBtn.onclick = () => { toast.style.opacity = '0'; };
    // auto hide
    setTimeout(() => { toast.style.opacity = '0'; }, 7000);
}

// Robust current user detection
function findCurrentUser() {
    try {
        if (window.auth && typeof window.auth.getCurrentUser === 'function') {
            const u = window.auth.getCurrentUser();
            if (u && u._id) return u;
        }
    } catch (e) {}
    try {
        if (typeof AuthManager !== 'undefined' && typeof AuthManager.getCurrentUser === 'function') {
            const u = AuthManager.getCurrentUser();
            if (u && u._id) return u;
        }
    } catch (e) {}
    // check common localStorage keys
    const keys = ['currentUser','user','auth_user','drainMasterUser','drainmaster_user','dm_current_user'];
    for (const k of keys) {
        try {
            const raw = localStorage.getItem(k);
            if (!raw) continue;
            const parsed = JSON.parse(raw);
            if (parsed && (parsed._id || parsed.id)) return { _id: parsed._id || parsed.id, ...parsed };
        } catch (e) { continue; }
    }
    return null;
}

// Poll for notifications for current user every 10 seconds (immediate poll)
function startNotificationPoll() {
    try {
        const user = findCurrentUser();
        if (!user) {
            console.log('[NOTIF] No current user detected; notifications polling disabled');
            return;
        }
        const userId = user._id;
        let lastSeenKey = `notifications_lastSeen_${userId}`;
        let lastSeen = parseInt(localStorage.getItem(lastSeenKey) || '0', 10) || 0;
        console.log('[NOTIF] Starting poll for user', userId, 'lastSeen=', lastSeen);

        async function poll() {
            try {
                const res = await fetch(`http://localhost:5000/api/notifications/${userId}`);
                const data = await res.json();
                console.log('[NOTIF] poll response', data);
                if (data.success && Array.isArray(data.notifications) && data.notifications.length > 0) {
                    // Notifications are sorted desc by created_at on backend; find newest
                    const newNotes = data.notifications.filter(n => {
                        const ts = n.created_at ? new Date(n.created_at).getTime() : 0;
                        return ts > lastSeen;
                    }).reverse(); // oldest-first
                    if (newNotes.length > 0) {
                        newNotes.forEach(n => showToast(n.message));
                        const newestTs = newNotes[newNotes.length-1].created_at ? new Date(newNotes[newNotes.length-1].created_at).getTime() : Date.now();
                        lastSeen = newestTs;
                        localStorage.setItem(lastSeenKey, String(lastSeen));
                    }
                }
            } catch (e) {
                console.error('[NOTIF] poll error', e);
            }
        }

        // immediate poll then interval
        poll();
        setInterval(poll, 10000);
    } catch (e) {
        console.error('[NOTIF] startNotificationPoll failed', e);
    }
}

// Start polling after app init
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(startNotificationPoll, 2000);
});

// Centralized stats loader
document.addEventListener('DOMContentLoaded', () => {
    // Only load once
    if (window.statsLoaded) return;
    console.log('[MAIN] Loading stats from backend');
    fetch('http://localhost:5000/api/stats')
        .then(res => res.json())
        .then(data => {
            if (data && data.success && data.stats) {
                const s = data.stats;
                const tr = document.getElementById('total-reports');
                const rr = document.getElementById('resolved-reports');
                if (tr && s.total_reports !== null && s.total_reports !== undefined) tr.textContent = s.total_reports;
                // Use resolved_count instead of resolved_reports
                if (rr && s.resolved_count !== null && s.resolved_count !== undefined) rr.textContent = s.resolved_count;
                window.statsLoaded = true;
                console.log('[MAIN] Stats loaded and flag set');
            }
        })
        .catch(err => console.error('[MAIN] Failed to load stats', err));
});

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    try {
        console.log('DOMContentLoaded fired, initializing DrainMasterApp...');
        window.drainMasterApp = new DrainMasterApp();
        console.log('DrainMasterApp initialized successfully:', window.drainMasterApp);
    } catch (error) {
        console.error('Error initializing DrainMasterApp:', error);
    }
});

// Fallback initialization if DOMContentLoaded has already fired
if (document.readyState === 'loading') {
    // DOM is still loading, wait for DOMContentLoaded
} else {
    // DOM is already loaded, initialize immediately
    try {
        console.log('DOM already loaded, initializing DrainMasterApp immediately...');
        window.drainMasterApp = new DrainMasterApp();
        console.log('DrainMasterApp initialized successfully (fallback):', window.drainMasterApp);
    } catch (error) {
        console.error('Error initializing DrainMasterApp (fallback):', error);
    }
}

function submitReport(reportData) {
    if (!AuthManager.isAuthenticated()) {
        // Save report data to localStorage
        localStorage.setItem('pending_report', JSON.stringify(reportData));
        // Prompt login/signup
        if (window.auth && typeof window.auth.showLoginModal === 'function') {
            window.auth.showLoginModal();
        }
        // Show info alert
        if (window.auth && typeof window.auth.showAlert === 'function') {
            window.auth.showAlert('Please login or signup to submit your report.', 'info');
        }
        return;
    }
    // ...existing code to submit report to backend...
}

window.drainMasterApp = window.drainMasterApp || {};
window.drainMasterApp.submitPendingReport = function() {
    const pending = localStorage.getItem('pending_report');
    if (pending) {
        const reportData = JSON.parse(pending);
        // Submit the report
        submitReport(reportData);
        // Remove pending report
        localStorage.removeItem('pending_report');
    }
};

// Replace the previous window.refreshStats implementation with a more robust, async version
// that also emits an event and supports cross-tab refresh requests.
window.refreshStats = async function(force = false) {
    try {
        if (window._refreshStatsInFlight && !force) {
            return;
        }
        window._refreshStatsInFlight = true;
        const res = await fetch('http://localhost:5000/api/stats');
        const data = await res.json();
        if (data && data.success && data.stats) {
            const s = data.stats;
            const tr = document.getElementById('total-reports');
            const rr = document.getElementById('resolved-reports');
            if (tr && s.total_reports !== undefined && s.total_reports !== null) tr.textContent = s.total_reports;
            // Use resolved_count instead of resolved_reports
            if (rr && s.resolved_count !== undefined && s.resolved_count !== null) rr.textContent = s.resolved_count;
            try {
                window.dispatchEvent(new CustomEvent('drainmaster:stats-updated', { detail: s }));
            } catch (e) {
                console.warn('Could not dispatch stats-updated event', e);
            }
        }
    } catch (e) {
        console.error('refreshStats failed', e);
    } finally {
        window._refreshStatsInFlight = false;
    }
};

// Helper to request a stats refresh across tabs/windows and immediately in this tab.
// Other tabs will pick up the change via the 'storage' event.
window.requestStatsRefresh = function() {
    try {
        const now = Date.now();
        localStorage.setItem('drainmaster_stats_refresh', String(now));
    } catch (e) {
        console.warn('requestStatsRefresh: localStorage not available', e);
    }
    // Also trigger an immediate refresh in this tab
    try { window.refreshStats(true); } catch (e) { /* silent */ }
};

// Listen for custom events so other modules can just dispatch events to refresh stats.
window.addEventListener('drainmaster:stats-refresh', () => {
    try { window.refreshStats(); } catch (e) { console.error(e); }
});

// Convenience: some modules may dispatch a "report-resolved" event when they mark a report resolved.
// React to that by requesting a stats refresh.
window.addEventListener('drainmaster:report-resolved', () => {
    try { window.requestStatsRefresh(); } catch (e) { console.error(e); }
});

// Cross-tab: when another tab sets the special key, refresh stats here as well.
window.addEventListener('storage', (evt) => {
    try {
        if (!evt) return;
        if (evt.key === 'drainmaster_stats_refresh') {
            // another tab requested refresh
            window.refreshStats(true);
        }
    } catch (e) {
        console.error('storage handler error', e);
    }
});

// Backwards-compatible: ensure modules that still call window.refreshStats() work fine.
// ...existing code...

// Add event listener for "Load More Reports" button (fix: only append new reports, not reload all)
document.addEventListener('DOMContentLoaded', () => {
    // ...existing code...
    const loadMoreBtn = document.getElementById('load-more-reports');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', async () => {
            // Increment page and fetch only new reports
            window.drainMasterApp.reportsPage = (window.drainMasterApp.reportsPage || 1) + 1;
            await window.drainMasterApp.loadReports(window.drainMasterApp.reportsPage);
        });
    }
    // ...existing code...
});
