// Profile Page JavaScript
class ProfilePage {
    constructor() {
        this.apiBaseUrl = 'http://localhost:5000/api';
        this.currentUser = null;
        this.profileData = null;
        this.init();
    }

    async init() {
        this.setupEventListeners();
        await this.loadProfile();
    }

    setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.target.dataset.tab);
            });
        });

        // Close modal buttons
        document.getElementById('close-login-modal')?.addEventListener('click', () => {
            document.getElementById('loginModal').classList.add('hidden');
        });

        document.getElementById('close-signup-modal')?.addEventListener('click', () => {
            document.getElementById('signupModal').classList.add('hidden');
        });

        // Logout button
        document.getElementById('logout-btn')?.addEventListener('click', () => {
            if (window.auth && window.auth.logout) {
                window.auth.logout();
            }
            window.location.href = 'index.html';
        });
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active', 'border-blue-500', 'text-blue-600');
            btn.classList.add('border-transparent', 'text-gray-500');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active', 'border-blue-500', 'text-blue-600');

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.add('hidden');
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}-tab`).classList.remove('hidden');
        document.getElementById(`${tabName}-tab`).classList.add('active');

        // Load content for the tab
        this.loadTabContent(tabName);
    }

    async loadTabContent(tabName) {
        if (!this.profileData) return;

        switch (tabName) {
            case 'reports':
                this.renderReports();
                break;
            case 'upvoted':
                await this.loadUpvotedPosts();
                break;
            case 'comments':
                this.renderComments();
                break;
        }
    }

    async loadProfile() {
        try {
            // Get current user
            this.currentUser = (window.auth && typeof window.auth.getCurrentUser === 'function')
                ? window.auth.getCurrentUser()
                : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;

            if (!this.currentUser) {
                this.showError();
                return;
            }

            // Fetch profile data
            const response = await fetch(`${this.apiBaseUrl}/user/${this.currentUser._id}/profile`);
            const data = await response.json();

            if (data.success) {
                this.profileData = data;
                this.renderProfile();
                this.loadTabContent('reports'); // Load initial tab
            } else {
                this.showError();
            }
        } catch (error) {
            console.error('Error loading profile:', error);
            this.showError();
        }
    }

    renderProfile() {
        const { user, reports, upvotes, comments } = this.profileData;

        // User info
        document.getElementById('profile-username').textContent = user.username || user.name || 'Anonymous';
        document.getElementById('profile-email').textContent = user.email || '';
        document.getElementById('profile-joined').textContent = user.created_at ? new Date(user.created_at).toLocaleDateString() : 'Unknown';

        // Stats
        document.getElementById('total-reports').textContent = reports.length;
        document.getElementById('total-upvotes').textContent = upvotes;
        document.getElementById('total-comments').textContent = comments.length;

        // Show content
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('profile-content').classList.remove('hidden');
    }

    renderReports() {
        const container = document.getElementById('reports-list');
        const { reports } = this.profileData;

        if (reports.length === 0) {
            container.innerHTML = '<div class="text-center py-8 text-gray-500">No reports yet. <a href="report.html" class="text-blue-500 hover:text-blue-700">Create your first report</a></div>';
            return;
        }

        container.innerHTML = reports.map(report => `
            <div class="bg-gray-50 rounded-lg p-4 border border-gray-200 mobile-card">
                <div class="flex justify-between items-start">
                    <div class="flex-1">
                        <h4 class="font-semibold text-gray-900 mb-2">${report.title}</h4>
                        <p class="text-gray-600 text-sm mb-2">${report.description.substring(0, 150)}${report.description.length > 150 ? '...' : ''}</p>
                        <div class="flex items-center space-x-4 text-xs text-gray-500">
                            <span>📍 ${report.latitude?.toFixed(4)}, ${report.longitude?.toFixed(4)}</span>
                            <span>📅 ${report.created_at ? new Date(report.created_at).toLocaleDateString() : ''}</span>
                            <span>👍 ${report.upvotes || 0}</span>
                            <span>💬 ${report.comments ? report.comments.length : 0}</span>
                        </div>
                    </div>
                    <div class="ml-4 flex flex-row gap-2 mobile-btn-group">
                        <button onclick="profilePage.viewReportDetails('${report._id}')" class="text-blue-500 text-sm px-3 py-1 rounded hover:bg-blue-100 min-w-[90px]">
                            View Report
                        </button>
                        <button class="delete-report-btn text-red-500 text-sm px-3 py-1 rounded hover:bg-red-100 min-w-[90px]" data-report-id="${report._id}">
                            Delete
                        </button>
                    </div>
                </div>
            </div>
        `).join('');

        // Add delete handlers
        container.querySelectorAll('.delete-report-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const reportId = btn.getAttribute('data-report-id');
                if (confirm('Are you sure you want to delete this report?')) {
                    btn.disabled = true;
                    try {
                        const res = await fetch(`${this.apiBaseUrl}/report/${reportId}`, { method: 'DELETE' });
                        const data = await res.json();
                        if (data.success) {
                            btn.closest('.bg-gray-50').remove();
                            // Update stats
                            this.profileData.reports = this.profileData.reports.filter(r => r._id !== reportId);
                            document.getElementById('total-reports').textContent = this.profileData.reports.length;
                        }
                    } finally {
                        btn.disabled = false;
                    }
                }
            });
        });
    }

    async loadUpvotedPosts() {
        const container = document.getElementById('upvoted-list');
        
        try {
            // Get all reports and filter by upvoted ones
            const response = await fetch(`${this.apiBaseUrl}/reports`);
            const data = await response.json();

            if (data.success) {
                const upvotedReports = data.reports.filter(report => 
                    report.upvoted_by && report.upvoted_by.includes(this.currentUser._id)
                );

                document.getElementById('upvoted-posts').textContent = upvotedReports.length;

                if (upvotedReports.length === 0) {
                    container.innerHTML = '<div class="text-center py-8 text-gray-500">No upvoted posts yet. <a href="index.html" class="text-blue-500 hover:text-blue-700">Browse reports</a></div>';
                    return;
                }

                container.innerHTML = upvotedReports.map(report => `
                    <div class="bg-gray-50 rounded-lg p-4 border border-gray-200 mobile-card">
                        <div class="flex justify-between items-start">
                            <div class="flex-1">
                                <h4 class="font-semibold text-gray-900 mb-2">${report.title}</h4>
                                <p class="text-gray-600 text-sm mb-2">${report.description.substring(0, 150)}${report.description.length > 150 ? '...' : ''}</p>
                                <div class="flex items-center space-x-4 text-xs text-gray-500">
                                    <span>👤 ${report.user_name || 'Anonymous'}</span>
                                    <span>📍 ${report.latitude?.toFixed(4)}, ${report.longitude?.toFixed(4)}</span>
                                    <span>📅 ${report.created_at ? new Date(report.created_at).toLocaleDateString() : ''}</span>
                                    <span>👍 ${report.upvotes || 0}</span>
                                    <span>💬 ${report.comments ? report.comments.length : 0}</span>
                                </div>
                            </div>
                            <div class="ml-4 flex flex-row gap-2 mobile-btn-group">
                                <button onclick="profilePage.viewReportDetails('${report._id}')" class="text-blue-500 text-sm px-3 py-1 rounded hover:bg-blue-100 min-w-[90px]">
                                    View Report
                                </button>
                            </div>
                        </div>
                    </div>
                `).join('');
            }
        } catch (error) {
            console.error('Error loading upvoted posts:', error);
            container.innerHTML = '<div class="text-center py-8 text-red-500">Failed to load upvoted posts</div>';
        }
    }

    renderComments() {
        const container = document.getElementById('comments-list');
        const { comments } = this.profileData;

        if (comments.length === 0) {
            container.innerHTML = '<div class="text-center py-8 text-gray-500">No comments yet. <a href="index.html" class="text-blue-500 hover:text-blue-700">Browse reports</a></div>';
            return;
        }

        container.innerHTML = comments.map(comment => `
            <div class="bg-gray-50 rounded-lg p-4 border border-gray-200 mobile-card">
                <div class="flex justify-between items-start">
                    <div class="flex-1">
                        <p class="text-gray-800 mb-2">${comment.text}</p>
                        <div class="flex items-center space-x-4 text-xs text-gray-500">
                            <span>On: <span class="font-medium">${comment.report_title || 'Unknown Report'}</span></span>
                            <span>📅 ${comment.created_at ? new Date(comment.created_at).toLocaleDateString() : ''}</span>
                        </div>
                    </div>
                    <div class="ml-4 flex flex-row gap-2 mobile-btn-group">
                        <button onclick="profilePage.viewReportDetails('${comment.report_id}')" class="text-blue-500 text-sm px-3 py-1 rounded hover:bg-blue-100 min-w-[90px]">
                            View Report
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    async viewReportDetails(reportId) {
        try {
            // Fetch report data
            const response = await fetch(`${this.apiBaseUrl}/report/${reportId}`);
            const data = await response.json();
            
            if (!data.success) {
                alert('Report not found');
                return;
            }
            
            const report = data.report;
            
            // Fetch comments
            let comments = [];
            try {
                const res = await fetch(`${this.apiBaseUrl}/report/${reportId}/comments`);
                const commentsData = await res.json();
                if (commentsData.success) comments = commentsData.comments;
            } catch (e) { comments = []; }
            
            // Get current user
            const user = (window.auth && typeof window.auth.getCurrentUser === 'function')
                ? window.auth.getCurrentUser()
                : (typeof AuthManager !== 'undefined' && AuthManager.getCurrentUser) ? AuthManager.getCurrentUser() : null;
            
            // Create and show modal
            const modal = document.createElement('div');
            modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 mobile-modal';
            modal.innerHTML = `
                <div class="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto mobile-card">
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
                        <div><strong>👤 Reporter:</strong><br>${report.user_name || 'Anonymous'}</div>
                        <div><strong>👍 Upvotes:</strong><br>${report.upvotes || 0}</div>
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
                    <div class="flex flex-row gap-2 justify-end mt-4 mobile-btn-group">
                        <button onclick="this.closest('.fixed').remove()" class="px-4 py-2 text-gray-600 hover:text-gray-800 min-w-[90px]">Close</button>
                        <a href="index.html?report=${report._id}&map=true" class="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 min-w-[110px]">🗺️ View on Map</a>
                        <button onclick="profilePage.upvoteReport('${report._id}')" class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 min-w-[90px]">👍 Upvote</button>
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
        } catch (error) {
            console.error('Error loading report details:', error);
            alert('Error loading report details');
        }
    }

    async upvoteReport(reportId) {
        if (!this.currentUser) {
            alert('Please log in to upvote.');
            return;
        }
        try {
            const response = await fetch(`${this.apiBaseUrl}/report/${reportId}/upvote`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ user_id: this.currentUser._id })
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Update the upvote count in the modal if it exists
                const upvoteBtn = document.querySelector(`button[onclick="profilePage.upvoteReport('${reportId}')"]`);
                if (upvoteBtn) {
                    upvoteBtn.textContent = `👍 Upvote (${data.upvotes})`;
                }
            } else {
                console.error('Error upvoting report:', data.message);
            }
        } catch (error) {
            console.error('Error upvoting report:', error);
        }
    }

    showError() {
        document.getElementById('loading').classList.add('hidden');
        document.getElementById('error').classList.remove('hidden');
    }
}

// Initialize profile page when DOM is loaded
let profilePage;
document.addEventListener('DOMContentLoaded', () => {
    profilePage = new ProfilePage();
    window.profilePage = profilePage; // Make it globally accessible
}); 