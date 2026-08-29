let currentUser = null;
let currentTab = 'feed';

// Загрузка текущего пользователя
async function loadCurrentUser() {
    const res = await fetch('/api/current_user');
    if (!res.ok) {
        window.location.href = '/';
        return;
    }
    currentUser = await res.json();
    
    document.getElementById('sidebar-user').innerHTML = `
        <div class="user-avatar">${escapeHtml(currentUser.avatar)}</div>
        <div class="user-name">${escapeHtml(currentUser.name)}</div>
        <div class="user-username">@${escapeHtml(currentUser.username)}</div>
    `;
    document.getElementById('create-post-avatar').innerHTML = currentUser.avatar;
}

// Переключение вкладок
function initTabs() {
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            currentTab = tab;
            
            document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
            document.getElementById(`${tab}-tab`).classList.add('active');
            
            if (tab === 'feed') loadFeed();
            if (tab === 'nearby') loadNearby();
            if (tab === 'chats') loadMessages();
            if (tab === 'profile') loadProfile(currentUser.username);
        });
    });
}

// Выход
async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/';
}

// Загрузка сообщений чата
async function loadMessages() {
    const res = await fetch('/api/messages');
    const data = await res.json();
    const container = document.getElementById('messages-container');
    
    if (!container) return;
    container.innerHTML = '';
    
    if (!data.messages || data.messages.length === 0) {
        container.innerHTML = '<div class="welcome-message"><span>🗺️</span><p>Добро пожаловать в Localy</p></div>';
    } else {
        data.messages.forEach(msg => {
            const isOwn = msg.username === currentUser?.username;
            const div = document.createElement('div');
            div.className = `message ${isOwn ? 'message-own' : 'message-other'}`;
            div.innerHTML = `
                <div class="message-avatar">${escapeHtml(msg.avatar)}</div>
                <div class="message-content">
                    <div class="message-header">
                        <span class="message-name">${escapeHtml(msg.name)}</span>
                        <span>${escapeHtml(msg.time)}</span>
                    </div>
                    <div class="message-bubble">${escapeHtml(msg.text)}</div>
                </div>
            `;
            container.appendChild(div);
        });
    }
    container.scrollTop = container.scrollHeight;
}

// Отправка сообщения
async function sendMessage() {
    const input = document.getElementById('message-input');
    const text = input?.value.trim();
    if (!text) return;
    
    await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
    });
    
    input.value = '';
    await loadMessages();
}

// Эскейп HTML
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// Инициализация
async function init() {
    await loadCurrentUser();
    initTabs();
    await loadFeed();
    
    const sendBtn = document.getElementById('send-btn');
    const messageInput = document.getElementById('message-input');
    
    if (sendBtn) sendBtn.addEventListener('click', sendMessage);
    if (messageInput) {
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendMessage();
        });
    }
}

init();