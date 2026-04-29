// filepath: c:\Users\veerendra\Downloads\drainmaster\frontend\js\solvers.js
const apiBase = 'http://localhost:5000/api';

function showAlert(message, type = 'info') {
    const container = document.getElementById('solver-alert');
    if (!container) return;
    container.innerHTML = `<div class="p-3 rounded ${type === 'success' ? 'bg-green-50 text-green-800' : 'bg-blue-50 text-blue-800'}">${message}</div>`;
    setTimeout(() => container.innerHTML = '', 4000);
}

async function loadOpenReports() {
    const list = document.getElementById('solvers-list');
    if (!list) return;
    list.innerHTML = '<div class="text-gray-500">Loading reports...</div>';
    try {
        const res = await fetch(`${apiBase}/reports?status=open`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Failed to load reports');
        renderReports(data.reports || []);
    } catch (e) {
        console.error('Failed to load open reports:', e);
        list.innerHTML = '<div class="text-red-500">Failed to load reports.</div>';
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getResolverIdentity() {
    try {
        const stored = localStorage.getItem('solver_identity');
        if (stored) return JSON.parse(stored);
    } catch (e) { /* ignore */ }
    // Prompt fallback
    const resolver_id = prompt('Enter your resolver ID (leave blank to only use your name):');
    let resolver_name = prompt('Enter your name (displayed as resolver):');
    if (!resolver_name && !resolver_id) return null;
    if (!resolver_name) resolver_name = resolver_id || 'Resolver';
    const identity = { resolver_id: resolver_id || null, resolver_name };
    try { localStorage.setItem('solver_identity', JSON.stringify(identity)); } catch (e) {}
    return identity;
}

function renderReports(reports) {
    const list = document.getElementById('solvers-list');
    if (!list) return;
    // Exclude resolved reports
    reports = (reports || []).filter(r => (r.status || 'open').toLowerCase() !== 'resolved');
    if (!reports || reports.length === 0) {
        list.innerHTML = '<div class="text-gray-500">No open reports found.</div>';
        return;
    }
    list.innerHTML = '';

    const myIdentity = (() => { try { return JSON.parse(localStorage.getItem('solver_identity')||'null'); } catch(e){ return null; } })();

    reports.forEach(r => {
        const card = document.createElement('div');
        card.className = 'p-4 border rounded-lg bg-gray-50 flex flex-col md:flex-row md:justify-between';
        const claimedBy = r.resolver_name ? ` • Claimed by: ${escapeHtml(r.resolver_name)}` : '';
        card.innerHTML = `
            <div>
                <div class="font-medium text-gray-800 mb-1">${escapeHtml(r.title || 'No title')}</div>
                <div class="text-sm text-gray-600 mb-2">${escapeHtml((r.description || '').slice(0, 120))}${(r.description || '').length > 120 ? '...' : ''}</div>
                <div class="text-xs text-gray-500">📍 ${r.latitude?.toFixed(4) || 'N/A'}, ${r.longitude?.toFixed(4) || 'N/A'}</div>
                <div class="text-xs text-gray-500 mt-1">Status: ${escapeHtml(r.status || 'open')}${claimedBy}</div>
            </div>
            <div class="mt-3 md:mt-0 flex gap-2 items-center">
                <button class="claim-btn bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-2 rounded" data-id="${r._id}">Claim</button>
                <button class="resolve-btn bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded" data-id="${r._id}">Mark Resolved</button>
                <button class="view-btn text-sm text-blue-600 hover:underline" data-id="${r._id}">View</button>
                ${r.status === 'claimed' && r.resolver_id && myIdentity && myIdentity.resolver_id === r.resolver_id ? `<button class="unclaim-btn bg-gray-300 text-gray-800 px-3 py-2 rounded" data-id="${r._id}">Unclaim</button>` : ''}
            </div>
        `;
        list.appendChild(card);
    });

    document.querySelectorAll('.claim-btn').forEach(btn => btn.addEventListener('click', claimReport));
    document.querySelectorAll('.resolve-btn').forEach(btn => btn.addEventListener('click', async (e) => { await resolveReport(e); await loadOpenReports(); if (typeof window.refreshStats === 'function') window.refreshStats(); }));
    document.querySelectorAll('.view-btn').forEach(btn => btn.addEventListener('click', (e) => viewReportModal(e.currentTarget.getAttribute('data-id'))));
    document.querySelectorAll('.unclaim-btn').forEach(btn => btn.addEventListener('click', unclaimReport));
}

async function claimReport(e) {
    const id = e.currentTarget.getAttribute('data-id');
    const identity = getResolverIdentity();
    if (!identity) { showAlert('Resolver identity required to claim a report','info'); return; }
    try {
        const res = await fetch(`${apiBase}/report/${id}/claim`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ resolver_id: identity.resolver_id, resolver_name: identity.resolver_name }) });
        const data = await res.json();
        if (data.success) { 
            showAlert('Report claimed','success'); 
            await loadOpenReports(); 
            await refreshStatsLocal(); // update resolved/total counts when available
        }
        else showAlert('Failed to claim: '+(data.error||'unknown'),'info');
    } catch (e) { console.error(e); showAlert('Network error while claiming report','info'); }
}

async function resolveReport(e) {
    // accept either event or id
    const id = e && e.currentTarget ? e.currentTarget.getAttribute('data-id') : e;
    const identity = getResolverIdentity();
    if (!identity) { showAlert('Resolver identity required to mark resolved','info'); return; }
    try {
        const res = await fetch(`${apiBase}/reports/${id}/resolve`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ resolver_id: identity.resolver_id }) });
        const data = await res.json();
        if (data.success) { 
            showAlert('Report marked resolved','success'); 
            await refreshStatsLocal(); // ensure UI counters update even if main.js isn't present
            return true; 
        }
        else { showAlert('Failed to mark resolved: '+(data.error||'unknown'),'info'); return false; }
    } catch (e) { console.error(e); showAlert('Network error while marking resolved','info'); return false; }
}

async function unclaimReport(e) {
    const id = e.currentTarget.getAttribute('data-id');
    const identity = JSON.parse(localStorage.getItem('solver_identity') || 'null');
    const body = {};
    if (identity && identity.resolver_id) body.resolver_id = identity.resolver_id;
    try {
        const res = await fetch(`${apiBase}/report/${id}/unclaim`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
        const data = await res.json();
        if (data.success) { showAlert('Report unclaimed','success'); await loadOpenReports(); await refreshStatsLocal(); }
        else showAlert('Failed to unclaim: '+(data.error||'unknown'),'info');
    } catch (e) { console.error(e); showAlert('Network error','info'); }
}

async function viewReportModal(reportId) {
    try {
        const res = await fetch(`${apiBase}/report/${reportId}`);
        const data = await res.json();
        if (!data.success) { showAlert('Failed to load report details','info'); return; }
        const report = data.report;
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                <div class="flex justify-between items-start mb-4">
                    <h2 class="text-xl font-bold text-gray-900">${escapeHtml(report.title || '')}</h2>
                    <button id="modal-close" class="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
                </div>
                <div class="mb-4">
                    <span class="px-3 py-1 text-sm font-medium rounded-full">${report.severity ? (report.severity.charAt(0).toUpperCase()+report.severity.slice(1)) : ''}</span>
                </div>
                <p class="text-gray-700 mb-4">${escapeHtml(report.description || '')}</p>
                ${report.image_url ? `<div class="mb-4"><img src="${report.image_url}" alt="Issue photo" class="w-full h-64 object-cover rounded-lg"></div>` : ''}
                <div class="grid grid-cols-2 gap-4 text-sm text-gray-600 mb-4">
                    <div><strong>📍 Location:</strong><br>${report.latitude?.toFixed(6) || 'N/A'}, ${report.longitude?.toFixed(6) || 'N/A'}</div>
                    <div><strong>📅 Reported:</strong><br>${report.created_at ? new Date(report.created_at).toLocaleString() : 'N/A'}</div>
                    <div><strong>🛠️ Assigned:</strong><br>${report.resolver_name || 'Unassigned'}</div>
                    <div><strong>📌 Status:</strong><br>${report.status ? report.status.charAt(0).toUpperCase() + report.status.slice(1) : 'Open'}</div>
                </div>
                <div class="flex gap-2 justify-end mt-4">
                    <button id="modal-claim" class="px-4 py-2 bg-yellow-500 text-white rounded">Claim</button>
                    <button id="modal-resolve" class="px-4 py-2 bg-green-600 text-white rounded">Mark Resolved</button>
                    <button id="modal-close-2" class="px-4 py-2 text-gray-600">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        // handlers
        modal.querySelector('#modal-close').addEventListener('click', () => modal.remove());
        modal.querySelector('#modal-close-2').addEventListener('click', () => modal.remove());
        modal.querySelector('#modal-claim').addEventListener('click', async () => { await claimReport({ currentTarget: { getAttribute: () => reportId } }); modal.remove(); await loadOpenReports(); });
        modal.querySelector('#modal-resolve').addEventListener('click', async () => { const ok = await resolveReport(reportId); if (ok) { modal.remove(); await loadOpenReports(); if (typeof window.refreshStats === 'function') window.refreshStats(); } });
    } catch (e) { console.error('Error opening report modal', e); showAlert('Error loading report','info'); }
}

// New helper: update stats counters on the page (used when main.js is not present)
async function refreshStatsLocal() {
    try {
        const res = await fetch(`${apiBase}/stats`);
        const data = await res.json();
        if (data && data.success && data.stats) {
            const s = data.stats;
            const tr = document.getElementById('total-reports');
            const rr = document.getElementById('resolved-reports');
            if (tr && s.total_reports !== undefined && s.total_reports !== null) tr.textContent = s.total_reports;
            if (rr && s.resolved_reports !== undefined && s.resolved_reports !== null) rr.textContent = s.resolved_reports;
        }
    } catch (e) {
        // silently ignore; not critical
        console.warn('refreshStatsLocal failed', e);
    }
}

// Init
document.addEventListener('DOMContentLoaded', () => {
    const refresh = document.getElementById('refresh-btn');
    if (refresh) refresh.addEventListener('click', loadOpenReports);
    loadOpenReports();
});