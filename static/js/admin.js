// ========== ЗАГРУЗКА СТАТИСТИКИ ==========
async function loadStats() {
    try {
        const res = await fetch('/api/admin/stats');
        const data = await res.json();
        
        document.getElementById('total-users').textContent = data.total_users || 0;
        document.getElementById('total-posts').textContent = data.total_posts || 0;
        document.getElementById('verified-users').textContent = data.verified_users || 0;
        document.getElementById('total-follows').textContent = data.total_follows || 0;
        document.getElementById('total-messages').textContent = data.total_messages || 0;
        document.getElementById('today-posts').textContent = data.today_posts || 0;
        document.getElementById('new-users-today').textContent = data.new_users_today || 0;
    } catch(e) {
        console.error('loadStats error:', e);
    }
}

// ========== ЗАГРУЗКА ПОЛЬЗОВАТЕЛЕЙ ==========
let allUsers = [];

async function loadUsers() {
    try {
        const res = await fetch('/api/admin/users');
        const data = await res.json();
        allUsers = data.users;
        renderUsers(allUsers);
    } catch(e) {
        console.error('loadUsers error:', e);
    }
}

function renderUsers(users) {
    const tbody = document.getElementById('admin-users-table');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    for (const user of users) {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td style="font-size: 32px;">${escapeHtml(user.avatar)}</td>
            <td><strong>${escapeHtml(user.name)}</strong></td>
            <td>@${escapeHtml(user.username)}</td>
            <td>${new Date(user.created_at).toLocaleDateString()}</td>
            <td>${user.is_verified ? '<span class="verified-badge">✅</span>' : '—'}</td>
            <td>${user.is_admin ? '👑 Админ' : '—'}</td>
            <td id="followers-count-${user.id}">...</td>
            <td>
                <button class="verify-btn" onclick="toggleVerify(${user.id}, ${!user.is_verified})">
                    ${user.is_verified ? 'Снять верификацию' : 'Выдать верификацию'}
                </button>
                <button class="admin-btn" onclick="toggleAdmin(${user.id}, ${!user.is_admin})">
                    ${user.is_admin ? 'Снять админа' : 'Сделать админом'}
                </button>
            </td>
        `;
        
        // Загружаем количество подписчиков для каждого пользователя
        loadFollowersCount(user.id);
    }
}

async function loadFollowersCount(userId) {
    try {
        const res = await fetch(`/api/user/${userId}/followers`);
        const data = await res.json();
        const span = document.getElementById(`followers-count-${userId}`);
        if (span) span.textContent = data.followers?.length || 0;
    } catch(e) {
        console.error('loadFollowersCount error:', e);
    }
}

// ========== ВЕРИФИКАЦИЯ ==========
async function toggleVerify(userId, isVerified) {
    try {
        const res = await fetch('/api/admin/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, is_verified: isVerified ? 1 : 0 })
        });
        if (res.ok) {
            loadUsers();
            loadStats();
        }
    } catch(e) {
        console.error('toggleVerify error:', e);
    }
}

// ========== НАЗНАЧЕНИЕ АДМИНА ==========
async function toggleAdmin(userId, isAdmin) {
    try {
        const res = await fetch('/api/admin/make_admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, is_admin: isAdmin ? 1 : 0 })
        });
        if (res.ok) {
            loadUsers();
            loadStats();
        }
    } catch(e) {
        console.error('toggleAdmin error:', e);
    }
}

// ========== НАКРУТКА ПОДПИСЧИКОВ ==========
document.getElementById('boost-btn')?.addEventListener('click', async () => {
    const username = document.getElementById('boost-username').value.trim();
    const count = parseInt(document.getElementById('boost-count').value) || 5;
    const resultDiv = document.getElementById('boost-result');
    
    if (!username) {
        resultDiv.innerHTML = '<span class="result-error">❌ Введите username пользователя</span>';
        return;
    }
    
    if (count < 1 || count > 10000) {
        resultDiv.innerHTML = '<span class="result-error">❌ Количество от 1 до 100</span>';
        return;
    }
    
    resultDiv.innerHTML = '<span class="result-warning">⏳ Добавление подписчиков...</span>';
    
    try {
        const res = await fetch('/api/admin/add_followers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: username, count: count })
        });
        const data = await res.json();
        
        if (data.success) {
            resultDiv.innerHTML = `<span class="result-success">✅ ${data.message}</span>`;
            loadUsers();
            loadStats();
            document.getElementById('boost-username').value = '';
        } else {
            resultDiv.innerHTML = `<span class="result-error">❌ Ошибка: ${data.error}</span>`;
        }
    } catch(e) {
        resultDiv.innerHTML = '<span class="result-error">❌ Ошибка соединения</span>';
    }
});

// ========== РАССЫЛКА ==========
document.getElementById('broadcast-btn')?.addEventListener('click', async () => {
    const message = document.getElementById('broadcast-message').value.trim();
    const resultDiv = document.getElementById('broadcast-result');
    
    if (!message) {
        resultDiv.innerHTML = '<span class="result-error">❌ Введите текст сообщения</span>';
        return;
    }
    
    resultDiv.innerHTML = '<span class="result-warning">⏳ Отправка рассылки...</span>';
    
    try {
        const res = await fetch('/api/admin/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: message })
        });
        const data = await res.json();
        
        if (data.success) {
            resultDiv.innerHTML = `<span class="result-success">✅ ${data.message}</span>`;
            document.getElementById('broadcast-message').value = '';
        } else {
            resultDiv.innerHTML = `<span class="result-error">❌ Ошибка: ${data.error}</span>`;
        }
    } catch(e) {
        resultDiv.innerHTML = '<span class="result-error">❌ Ошибка соединения</span>';
    }
});

// ========== ПОИСК ==========
document.getElementById('admin-search-input')?.addEventListener('input', (e) => {
    const search = e.target.value.toLowerCase();
    const filtered = allUsers.filter(u => 
        u.name.toLowerCase().includes(search) || 
        u.username.toLowerCase().includes(search)
    );
    renderUsers(filtered);
});

// ========== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ==========
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        document.getElementById(`${btn.dataset.tab}-tab`).classList.add('active');
        
        if (btn.dataset.tab === 'stats') loadStats();
        if (btn.dataset.tab === 'users') loadUsers();
    });
});

// ========== ЭСКЕЙП HTML ==========
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ========== ИНИЦИАЛИЗАЦИЯ ==========
loadStats();
loadUsers();