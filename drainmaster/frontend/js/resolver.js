// filepath: c:\Users\veerendra\Downloads\drainmaster\frontend\js\resolver.js
const apiBase = 'http://localhost:5000/api';

function showAlert(containerId, message, type='info'){
    const container = document.getElementById(containerId);
    container.innerHTML = `<div class="p-3 rounded ${type==='success'?'bg-green-50 text-green-800':'bg-red-50 text-red-800'}">${message}</div>`;
    setTimeout(()=> container.innerHTML='',4000);
}

async function login(e){
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    try{
        const res = await fetch(`${apiBase}/solver/login`, { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username, password})});
        const data = await res.json();
        if(data.success){
            localStorage.setItem('solver_identity', JSON.stringify({resolver_id: data.resolver._id, resolver_name: data.resolver.name}));
            // Redirect to solvers page so resolver can act on reports
            window.location.href = 'solvers.html';
        } else {
            showAlert('resolver-alert', data.error || 'Login failed');
        }
    }catch(e){
        console.error(e);
        showAlert('resolver-alert','Network error during login');
    }
}

async function loadActivities(){
    const container = document.getElementById('resolver-activities');
    const stored = localStorage.getItem('solver_identity');
    if(!stored){ container.innerHTML = 'Log in or sign up to view activities.'; return; }
    const identity = JSON.parse(stored);
    container.innerHTML = 'Loading...';
    try{
        const res = await fetch(`${apiBase}/resolver/${identity.resolver_id}/activities`);
        const data = await res.json();
        if(!data.success) throw new Error(data.error || 'Failed');
        if(!data.reports || data.reports.length===0){ container.innerHTML = '<div class="text-gray-500">No activities yet.</div>'; return; }
        container.innerHTML = data.reports.map(r => `
            <div class="p-3 border rounded bg-gray-50">
                <div class="font-medium">${r.title || 'Untitled'}</div>
                <div class="text-xs text-gray-500">Status: ${r.status || ''} • Claimed: ${r.claimed_at ? new Date(r.claimed_at).toLocaleString() : 'N/A'}</div>
            </div>
        `).join('');
    }catch(e){ console.error(e); container.innerHTML = '<div class="text-red-500">Failed to load activities.</div>'; }
}

// Hook up forms
document.addEventListener('DOMContentLoaded', ()=>{
    const signupForm = document.getElementById('resolver-signup');
    const loginForm = document.getElementById('resolver-login');
    if(signupForm) {
        // remove signup handler if present
        try { signupForm.remove(); } catch(e){}
    }
    if(loginForm) loginForm.addEventListener('submit', login);
    loadActivities();
});