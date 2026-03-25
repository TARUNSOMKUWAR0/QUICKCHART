// Global State
let chartInstance = null;
let currentUser = null;
let currentChartId = null;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    checkAuthStatus();
    // Start with 3 empty rows
    for(let i=0; i<2; i++) { addDataRow(); }
});

// === UI Interactions ===

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('hidden');
    if (!document.getElementById('sidebar').classList.contains('hidden')) {
        loadProjects();
    }
}

function openAuthModal() {
    document.getElementById('auth-modal').classList.remove('hidden');
}

function closeAuthModal() {
    document.getElementById('auth-modal').classList.add('hidden');
    document.getElementById('auth-error').innerText = '';
}

function switchAuthTab(tab) {
    document.getElementById('auth-action').value = tab;
    const tabsContainer = document.querySelector('.auth-tabs');
    tabsContainer.innerHTML = '';
    
    if (tab === 'login') {
        tabsContainer.innerHTML = `
            <button class="tab active" onclick="switchAuthTab('login')">Login</button>
            <button class="tab" onclick="switchAuthTab('register')">Register</button>
        `;
        document.getElementById('auth-submit-btn').innerText = 'Login';
    } else {
        tabsContainer.innerHTML = `
            <button class="tab" onclick="switchAuthTab('login')">Login</button>
            <button class="tab active" onclick="switchAuthTab('register')">Register</button>
        `;
        document.getElementById('auth-submit-btn').innerText = 'Sign Up';
    }
    document.getElementById('auth-error').innerText = '';
}

function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    if (isError) {
        toast.classList.add('error');
    } else {
        toast.classList.remove('error');
    }
    toast.classList.remove('hidden');
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// === Data Entry Logic ===

function addDataRow(label = '', value = '') {
    const container = document.getElementById('data-rows-container');
    const row = document.createElement('div');
    row.className = 'data-row';
    row.innerHTML = `
        <input type="text" class="glass-input data-label" placeholder="Label" value="${label}">
        <input type="number" class="glass-input data-value" placeholder="Value" value="${value}">
        <button class="btn-icon remove-row" onclick="removeRow(this)"><i class="fa-solid fa-trash"></i></button>
    `;
    container.appendChild(row);
}

function removeRow(btn) {
    const row = btn.parentElement;
    if (document.querySelectorAll('.data-row').length > 2) { // 1 is header, +1 means at least 1 actual row remains
        row.remove();
    } else {
        showToast("Minimum one data row required", true);
    }
}

function getChartData() {
    const rows = document.querySelectorAll('#data-rows-container .data-row');
    const labels = [];
    const values = [];
    
    rows.forEach(row => {
        const labelInput = row.querySelector('.data-label').value.trim();
        const valueInput = row.querySelector('.data-value').value.trim();
        if (labelInput && valueInput !== '') {
            labels.push(labelInput);
            values.push(parseFloat(valueInput));
        }
    });
    return { labels, values };
}

// === Chart.js Logic ===

function generateChart() {
    const { labels, values } = getChartData();
    const title = document.getElementById('chart-title').value.trim();
    const type = document.getElementById('chart-type').value;

    if (labels.length === 0 || values.length === 0) {
        showToast("Please enter at least one valid data point", true);
        return;
    }

    document.getElementById('empty-state').style.display = 'none';
    document.querySelector('.canvas-container').style.display = 'block';

    const ctx = document.getElementById('myChart').getContext('2d');
    
    // Destroy previous instance
    if (chartInstance) {
        chartInstance.destroy();
    }

    const primaryColor = 'rgba(6, 182, 212, 0.8)';
    const borderColor = 'rgba(6, 182, 212, 1)';
    
    // For pie/polar, generate multiple colors
    const backgroundColors = labels.map((_, i) => `hsl(${i * (360 / labels.length)}, 70%, 60%)`);

    const isMultiColor = ['pie', 'polarArea'].includes(type);

    chartInstance = new Chart(ctx, {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: title || 'Dataset 1',
                data: values,
                backgroundColor: isMultiColor ? backgroundColors : primaryColor,
                borderColor: isMultiColor ? backgroundColors : borderColor,
                borderWidth: 1,
                fill: type === 'line' ? false : true,
                tension: 0.4 // smooth lines for line chart
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: '#f8fafc' } // White text
                },
                title: {
                    display: !!title,
                    text: title,
                    color: '#f8fafc',
                    font: { size: 18 }
                }
            },
            scales: ['pie', 'polarArea'].includes(type) ? {} : {
                y: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }
                },
                x: {
                    ticks: { color: '#94a3b8' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }
                }
            }
        }
    });
}

// === API & Auth Logic ===

async function checkAuthStatus() {
    try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        
        if (data.user) {
            updateUIForUser(data.user);
        } else {
            updateUIForGuest();
        }
    } catch (e) {
        console.error("Failed to check auth status", e);
    }
}

async function handleAuth(e) {
    e.preventDefault();
    const action = document.getElementById('auth-action').value;
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    
    if (!username || !password) return;

    const endpoint = `/api/auth/${action}`;
    
    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const data = await res.json();
        
        if (!res.ok) {
            document.getElementById('auth-error').innerText = data.error || 'Authentication failed';
            return;
        }
        
        showToast(data.message);
        closeAuthModal();
        updateUIForUser(data.user);
        document.getElementById('username').value = '';
        document.getElementById('password').value = '';
        
    } catch (e) {
        document.getElementById('auth-error').innerText = 'Network error. Try again.';
    }
}

async function logout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        updateUIForGuest();
        showToast('Logged out successfully');
        document.getElementById('sidebar').classList.add('hidden');
    } catch (e) {
        console.error("Logout failed", e);
    }
}

function updateUIForUser(user) {
    currentUser = user;
    document.getElementById('auth-btn').classList.add('hidden');
    document.getElementById('user-menu').classList.remove('hidden');
    document.getElementById('welcome-msg').innerText = `Hi, ${user.username}`;
    document.getElementById('save-btn').classList.remove('hidden');
}

function updateUIForGuest() {
    currentUser = null;
    document.getElementById('auth-btn').classList.remove('hidden');
    document.getElementById('user-menu').classList.add('hidden');
    document.getElementById('save-btn').classList.add('hidden');
}

async function saveProject() {
    const { labels, values } = getChartData();
    const title = document.getElementById('chart-title').value.trim() || 'Untitled Chart';
    const type = document.getElementById('chart-type').value;

    if (labels.length === 0) {
        showToast('Cannot save an empty chart', true);
        return;
    }

    try {
        const res = await fetch('/api/charts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, chart_type: type, labels, values })
        });
        
        const data = await res.json();
        if (res.ok) {
            showToast('Project saved successfully!');
            currentChartId = data.chart_id;
            loadProjects(); // refresh sidebar if open
        } else {
            showToast(data.error || 'Failed to save', true);
        }
    } catch (e) {
        showToast('Network error while saving', true);
    }
}

async function loadProjects() {
    if (!currentUser) return;
    
    const container = document.getElementById('projects-list');
    container.innerHTML = '<p style="text-align:center; color: var(--text-secondary);">Loading...</p>';
    
    try {
        const res = await fetch('/api/charts');
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error);
        
        if (data.charts.length === 0) {
            container.innerHTML = '<p style="text-align:center; color: var(--text-secondary);">No saved projects found.</p>';
            return;
        }
        
        container.innerHTML = '';
        data.charts.forEach(chart => {
            const date = new Date(chart.created_at).toLocaleDateString();
            const card = document.createElement('div');
            card.className = 'project-card';
            card.innerHTML = `
                <div class="project-title">${chart.title}</div>
                <div class="project-meta">
                    <span>${chart.chart_type.toUpperCase()}</span>
                    <span>${date}</span>
                </div>
            `;
            // Click to load project
            card.onclick = () => loadChartData(chart);
            container.appendChild(card);
        });
    } catch (e) {
        container.innerHTML = '<p style="text-align:center; color: var(--danger);">Failed to load projects</p>';
    }
}

function loadChartData(chart) {
    document.getElementById('chart-title').value = chart.title;
    document.getElementById('chart-type').value = chart.chart_type;
    
    // Reconstruct data rows
    const container = document.getElementById('data-rows-container');
    container.innerHTML = '';
    
    chart.labels.forEach((label, idx) => {
        addDataRow(label, chart.values[idx]);
    });
    
    generateChart();
    
    // On mobile, might be nice to auto-close sidebar
    if (window.innerWidth < 1024) {
        toggleSidebar();
    }
    showToast('Project loaded');
}
