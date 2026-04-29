// DrainMaster Authentication Handler
class AuthManager {
    constructor() {
        this.apiBaseUrl = 'http://localhost:5000/api';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuthStatus();
    }

    setupEventListeners() {
        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) loginForm.addEventListener('submit', (e) => this.handleLogin(e));

        // Signup form
        const signupForm = document.getElementById('signupForm');
        if (signupForm) signupForm.addEventListener('submit', (e) => this.handleSignup(e));

        // Login button
        const loginBtn = document.getElementById('login-btn');
        if (loginBtn) loginBtn.addEventListener('click', () => this.showLoginModal());

        // Signup button
        const signupBtn = document.getElementById('signup-btn');
        if (signupBtn) signupBtn.addEventListener('click', () => this.showSignupModal());

        // Logout button
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) logoutBtn.addEventListener('click', () => this.logout());

        // Modal close buttons
        const closeLoginBtn = document.getElementById('close-login-modal');
        if (closeLoginBtn) closeLoginBtn.addEventListener('click', () => this.hideLoginModal());

        const closeSignupBtn = document.getElementById('close-signup-modal');
        if (closeSignupBtn) closeSignupBtn.addEventListener('click', () => this.hideSignupModal());

        // Modal switch buttons (support multiple per page)
        document.querySelectorAll('.switch-to-signup').forEach(btn => {
            btn.addEventListener('click', () => {
                this.hideLoginModal();
                this.showSignupModal();
            });
        });
        document.querySelectorAll('.switch-to-login').forEach(btn => {
            btn.addEventListener('click', () => {
                this.hideSignupModal();
                this.showLoginModal();
            });
        });
    }

    checkAuthStatus() {
        this.updateUI();
    }

    async handleLogin(e) {
        e.preventDefault();
        const form = e.target;
        const loginBtn = form.querySelector('button[type="submit"]');
        if (!loginBtn) return;

        // Add spinner
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<span class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></span>Logging in...';
        loginBtn.disabled = true;

        try {
            const data = {
                email: document.getElementById('loginEmail').value,
                password: document.getElementById('loginPassword').value
            };

            const response = await fetch(`${this.apiBaseUrl}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (result.success) {
                this.setCurrentUser(result.user);
                this.hideLoginModal();
                this.updateUI();
                this.showAlert('Login successful!', 'success');
                // Check for pending report
                if (localStorage.getItem('pending_report')) {
                    setTimeout(() => {
                        if (window.drainMasterApp && typeof window.drainMasterApp.submitPendingReport === 'function') {
                            window.drainMasterApp.submitPendingReport();
                        }
                    }, 500);
                }
            } else {
                this.showAlert(result.error, 'error');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'error');
        } finally {
            loginBtn.disabled = false;
            loginBtn.innerHTML = originalText;
        }
    }

    async handleSignup(e) {
        e.preventDefault();
        const form = e.target;
        const signupBtn = form.querySelector('button[type="submit"]');
        if (!signupBtn) return;

        // Add spinner
        const originalText = signupBtn.innerHTML;
        signupBtn.innerHTML = '<span class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></span>Signing up...';
        signupBtn.disabled = true;

        try {
            const data = {
                username: document.getElementById('signupName').value,
                email: document.getElementById('signupEmail').value,
                password: document.getElementById('signupPassword').value
            };

            const response = await fetch(`${this.apiBaseUrl}/signup`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (result.success) {
                this.setCurrentUser(result.user);
                this.hideSignupModal();
                this.updateUI();
                this.showAlert('Account created successfully!', 'success');
                // Check for pending report
                if (localStorage.getItem('pending_report')) {
                    setTimeout(() => {
                        if (window.drainMasterApp && typeof window.drainMasterApp.submitPendingReport === 'function') {
                            window.drainMasterApp.submitPendingReport();
                        }
                    }, 500);
                }

                // Increment hardcoded active users display
                try {
                    const el = document.getElementById('active-users');
                    if (el) {
                        const current = parseInt(el.textContent) || 0;
                        el.textContent = current + 1;
                    }
                } catch (e) {
                    console.error('Failed to increment active users display', e);
                }
            } else {
                this.showAlert(result.error, 'error');
            }
        } catch (error) {
            this.showAlert('Network error. Please try again.', 'error');
        } finally {
            signupBtn.disabled = false;
            signupBtn.innerHTML = originalText;
        }
    }

    setCurrentUser(user) {
        localStorage.setItem('drainmaster_user', JSON.stringify(user));
    }

    getCurrentUser() {
        const userStr = localStorage.getItem('drainmaster_user');
        return userStr ? JSON.parse(userStr) : null;
    }

    logout() {
        localStorage.removeItem('drainmaster_user');
        this.updateUI();
        window.location.reload();
    }

    showLoginModal() {
        const modal = document.getElementById('loginModal');
        if (modal) {
            modal.classList.remove('hidden');
        }
    }

    hideLoginModal() {
        const modal = document.getElementById('loginModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    showSignupModal() {
        const modal = document.getElementById('signupModal');
        if (modal) {
            modal.classList.remove('hidden');
        }
    }

    hideSignupModal() {
        const modal = document.getElementById('signupModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    updateUI() {
        const authButtons = document.getElementById('auth-buttons');
        const userProfile = document.getElementById('user-profile');
        const userName = document.getElementById('user-name');
        
        const user = this.getCurrentUser();
        
        if (user) {
            if (authButtons) authButtons.classList.add('hidden');
            if (userProfile) userProfile.classList.remove('hidden');
            if (userName) userName.textContent = user.name || user.username || 'User';
        } else {
            if (authButtons) authButtons.classList.remove('hidden');
            if (userProfile) userProfile.classList.add('hidden');
        }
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

    // Static method to check if user is authenticated
    static isAuthenticated() {
        const userStr = localStorage.getItem('drainmaster_user');
        return !!userStr;
    }

    // Static method to get current user
    static getCurrentUser() {
        const userStr = localStorage.getItem('drainmaster_user');
        return userStr ? JSON.parse(userStr) : null;
    }

    // Static method to logout
    static logout() {
        localStorage.removeItem('drainmaster_user');
        window.location.href = 'login.html';
    }
}

// Initialize authentication when DOM is loaded
let auth;
document.addEventListener('DOMContentLoaded', () => {
    auth = new AuthManager();
    window.auth = auth; // Make it globally accessible
});