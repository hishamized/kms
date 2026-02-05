// App Constants
const STORAGE_KEY = 'kandru_data';
const AUTH_KEY = 'kandru_auth';
const DAILY_CAP = 120;
const MONTHLY_BUDGET = 2640;
const DISCOUNT_PRICE = 8;
const ACTUAL_PRICE = 10;

// State
let hisabData = [];
let editMode = false;
let editEntryId = null;

// DOM Elements
const authContainer = document.getElementById('auth-container');
const appContainer = document.getElementById('app-container');
const loginForm = document.getElementById('login-form');
const tableBody = document.getElementById('table-body');
const emptyState = document.getElementById('empty-state');
const logoutBtn = document.getElementById('logout-btn');

// --- Initialization ---

document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    initTheme();
    setupEventListeners();
    
    // Set today's date in modal by default
    document.getElementById('entry-date').valueAsDate = new Date();
});

function setupEventListeners() {
    loginForm.addEventListener('submit', handleLogin);
    logoutBtn.addEventListener('click', handleLogout);
    
    document.getElementById('entry-form').addEventListener('submit', handleFormSubmit);
    
    // Close modal when clicking outside
    document.getElementById('entry-modal').addEventListener('click', (e) => {
        if (e.target.id === 'entry-modal') closeModal();
    });
}

// --- Authentication ---

function checkAuth() {
    const isAuth = sessionStorage.getItem(AUTH_KEY) === 'true';
    if (isAuth) {
        showApp();
    } else {
        showLogin();
    }
}

function handleLogin(e) {
    e.preventDefault();
    const user = document.getElementById('username').value;
    const pass = document.getElementById('password').value;
    
    // Hardcoded credentials as requested
    if (user === 'admin' && pass === 'admin123') {
        sessionStorage.setItem(AUTH_KEY, 'true');
        showApp();
    } else {
        const err = document.getElementById('login-error');
        err.classList.remove('hidden');
        err.classList.add('animate-pulse');
    }
}

function handleLogout() {
    sessionStorage.removeItem(AUTH_KEY);
    window.location.reload();
}

function showApp() {
    authContainer.classList.add('opacity-0', 'pointer-events-none');
    setTimeout(() => {
        authContainer.classList.add('hidden');
        appContainer.classList.remove('hidden');
        // Trigger reflow
        void appContainer.offsetWidth;
        appContainer.classList.remove('opacity-0');
        loadData();
    }, 500);
}

function showLogin() {
    authContainer.classList.remove('hidden');
}

// --- Data Management ---

function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        hisabData = JSON.parse(stored);
    } else {
        // Initial Dummy Data if empty
        hisabData = [];
    }
    renderUI();
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hisabData));
    renderUI();
}

// --- UI Rendering ---

function renderUI() {
    renderStats();
    renderTable();
}

function renderStats() {
    let totalSpent = 0;
    let totalRotis = 0;
    
    hisabData.forEach(entry => {
        totalSpent += entry.totalExpense;
        totalRotis += Number(entry.rotis);
    });
    
    const remaining = MONTHLY_BUDGET - totalSpent;
    
    animateValue('stat-spent', totalSpent);
    animateValue('stat-remaining', remaining);
    animateValue('stat-rotis', totalRotis);
    
    // Status color
    const statusEl = document.getElementById('stat-status');
    const remainingEl = document.getElementById('stat-remaining'); // Note: This updates the inner text, might be overwriting the currency symbol if not careful, animateValue handles number only?
    // Let's fix animateValue to prepend symbol
    
    if (remaining < 0) {
        statusEl.textContent = "Over Budget";
        statusEl.className = "text-xs text-red-500 mt-2 font-medium";
    } else {
        statusEl.textContent = "On Track";
        statusEl.className = "text-xs text-green-500 mt-2 font-medium";
    }
}

function animateValue(id, value) {
    const el = document.getElementById(id);
    // Simple text update for now, can add counting animation later if needed
    el.textContent = '₹' + value.toLocaleString();
    if(id === 'stat-rotis') el.textContent = value;
}

function renderTable() {
    tableBody.innerHTML = '';
    
    if (hisabData.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');
    
    // Sort by date descending
    const sortedData = [...hisabData].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    sortedData.forEach(entry => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors group";
        
        // Format Date
        const dateObj = new Date(entry.date);
        const dateStr = dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
        
tr.innerHTML = `
    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
        ${dateStr}
    </td>

    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
        ${entry.rotis}
        <span class="text-xs text-gray-400">(@ ${DISCOUNT_PRICE})</span>
    </td>

    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">
        ₹${entry.dailyExpense}
    </td>

    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">
        ₹${entry.additional}
    </td>

    <td class="px-6 py-4 whitespace-nowrap text-sm font-bold text-primary-600 dark:text-primary-400 font-mono">
        ₹${entry.totalExpense}
    </td>
<td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
    ${entry.collectedBy || '-'}
</td>

    <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium flex justify-end gap-3">
        <!-- Edit -->
        <button onclick="editEntry(${entry.id})"
            class="text-blue-400 hover:text-blue-600 transition-colors opacity-0 group-hover:opacity-100">
            ✏️
        </button>

        <!-- Delete -->
        <button onclick="deleteEntry(${entry.id})"
            class="text-red-400 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100">
            🗑️
        </button>
    </td>
`;

        tableBody.appendChild(tr);
    });
}

// --- CRUD Operations ---

function handleFormSubmit(e) {
    e.preventDefault();

    const rotis = parseInt(document.getElementById('entry-rotis').value) || 0;
    const additional = parseInt(document.getElementById('entry-additional').value) || 0;
    const date = document.getElementById('entry-date').value;
    const collected = document.getElementById('entry-collected').value;

    const rotiCost = rotis * DISCOUNT_PRICE;
    const total = rotiCost + additional;

    if (editMode) {
        const index = hisabData.findIndex(e => e.id === editEntryId);
        if (index !== -1) {
            hisabData[index] = {
                ...hisabData[index],
                date,
                rotis,
                collectedBy: collected,
                dailyExpense: rotiCost,
                additional,
                totalExpense: total
            };
        }
    } else {
        hisabData.push({
            id: Date.now(),
            date,
            rotis,
            collectedBy: collected,
            batchId: 1,
            actualPrice: ACTUAL_PRICE,
            discountPrice: DISCOUNT_PRICE,
            dailyExpense: rotiCost,
            additional,
            totalExpense: total
        });
    }

    saveData();
    closeModal();
    resetForm();
}


function deleteEntry(id) {
    if(confirm('Are you sure you want to delete this entry?')) {
        hisabData = hisabData.filter(item => item.id !== id);
        saveData();
    }
}
function editEntry(id) {
    const entry = hisabData.find(e => e.id === id);
    if (!entry) return;

    editMode = true;
    editEntryId = id;

    document.getElementById('entry-date').value = entry.date;
    document.getElementById('entry-rotis').value = entry.rotis;
    document.getElementById('entry-additional').value = entry.additional;
    document.getElementById('entry-collected').value = entry.collectedBy;

    calculatePreview();
    openModal();
}

// --- Logic Helpers ---

function calculatePreview() {
    const rotis = parseInt(document.getElementById('entry-rotis').value) || 0;
    const additional = parseInt(document.getElementById('entry-additional').value) || 0;
    
    const rotiCost = rotis * DISCOUNT_PRICE;
    const total = rotiCost + additional;
    
    document.getElementById('preview-roti-cost').textContent = rotiCost;
    document.getElementById('preview-total').textContent = '₹' + total;
    
    // Suggestion logic
    const remainingToCap = DAILY_CAP - total;
    const suggestionEl = document.getElementById('suggestion-text');
    
    if (remainingToCap > 0) {
        suggestionEl.textContent = `Suggestion: You can spend ₹${remainingToCap} more to reach ₹120 cap.`;
        suggestionEl.className = "text-xs text-blue-500 mt-1";
    } else if (remainingToCap < 0) {
        suggestionEl.textContent = `Alert: You are ₹${Math.abs(remainingToCap)} over the daily cap!`;
        suggestionEl.className = "text-xs text-orange-500 mt-1 font-bold";
    } else {
         suggestionEl.textContent = `Perfect! You hit the exact daily cap.`;
         suggestionEl.className = "text-xs text-green-500 mt-1 font-bold";
    }
}

// --- UI Helpers ---

function openModal() {
    const modal = document.getElementById('entry-modal');
    modal.classList.remove('hidden');
    // Trigger reflow for animation
    void modal.offsetWidth;
    modal.classList.remove('opacity-0');
    
    // Reset preview
    calculatePreview();
}

function closeModal() {
    const modal = document.getElementById('entry-modal');
    modal.classList.add('opacity-0');

    setTimeout(() => {
        modal.classList.add('hidden');
        resetForm();
    }, 300);
}

// --- Export / Import ---

function exportData() {
    const dataStr = JSON.stringify(hisabData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `kandru_hisab_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importData(input) {
    const file = input.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const json = JSON.parse(e.target.result);
            if (Array.isArray(json)) {
                hisabData = json;
                saveData();
                alert('Data imported successfully!');
            } else {
                alert('Invalid file format.');
            }
        } catch (err) {
            alert('Error parsing JSON file.');
        }
    };
    reader.readAsText(file);
    // Reset input
    input.value = '';
}

// --- Theme Toggling ---
function initTheme() {
    const themeBtn = document.getElementById('theme-toggle');
    const html = document.documentElement;
    
    // Check local storage or system
    if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        html.classList.add('dark');
    } else {
        html.classList.remove('dark');
    }
    updateThemeIcon();
    
    themeBtn.addEventListener('click', () => {
        html.classList.toggle('dark');
        if (html.classList.contains('dark')) {
            localStorage.theme = 'dark';
        } else {
            localStorage.theme = 'light';
        }
        updateThemeIcon();
    });
}

function updateThemeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    const sun = document.querySelector('.sun');
    const moon = document.querySelector('.moon');
    
    if (isDark) {
        sun.classList.remove('hidden');
        moon.classList.add('hidden');
    } else {
        sun.classList.add('hidden');
        moon.classList.remove('hidden');
    }
}

function exportExcel() {
    if (hisabData.length === 0) {
        alert('No data to export');
        return;
    }

    const sheetData = hisabData.map(e => ({
        Date: e.date,
        Rotis: e.rotis,
        "Roti Cost": e.dailyExpense,
        Additional: e.additional,
        Total: e.totalExpense,
        CollectedBy: e.collectedBy
    }));

    const worksheet = XLSX.utils.json_to_sheet(sheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Hisab');

    XLSX.writeFile(
        workbook,
        `kandru_hisab_${new Date().toISOString().slice(0,10)}.xlsx`
    );
}


function exportPDF() {
    if (hisabData.length === 0) {
        alert('No data to export');
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text('Kandru Hisab Report', 14, 15);

    const tableData = hisabData.map(e => ([
        e.date,
        e.rotis,
        `₹${e.dailyExpense}`,
        `₹${e.additional}`,
        `₹${e.totalExpense}`,
        e.collectedBy
    ]));

    doc.autoTable({
        head: [['Date', 'Rotis', 'Roti Cost', 'Additional', 'Total', 'Collected By']],
        body: tableData,
        startY: 25,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [124, 58, 237] }
    });

    doc.save(`kandru_hisab_${new Date().toISOString().slice(0,10)}.pdf`);
}
function resetForm() {
    editMode = false;
    editEntryId = null;

    document.getElementById('entry-form').reset();
    document.getElementById('entry-date').valueAsDate = new Date();
    calculatePreview();
}

