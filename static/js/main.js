let currentUser = null;
let currentPage = 'feed';

// Загрузка текущего пользователя
async function loadCurrentUser() {
    try {
        const res = await fetch('/api/current_user');
        if (!res.ok) {
            window.location.href = '/';
            return;
        }
        currentUser = await res.json();
        
        // Обновляем сайдбар
        const sidebarUser = document.getElementById('sidebar-user');
        if (sidebarUser) {
            sidebarUser.innerHTML = `
                <div class="user-avatar">${escapeHtml(currentUser.avatar)}</div>
                <div class="user-name">${escapeHtml(currentUser.name)}</div>
                <div class="user-username">@${escapeHtml(currentUser.username)}</div>
            `;
        }
        
        // Загружаем непрочитанные уведомления
        loadUnreadCount();
    } catch(e) {
        console.error('loadCurrentUser error:', e);
        window.location.href = '/';
    }
}

// Загрузка непрочитанных уведомлений
async function loadUnreadCount() {
    try {
        const res = await fetch('/api/notifications/unread_count');
        const data = await res.json();
        const badge = document.getElementById('notif-badge');
        if (badge) {
            if (data.count > 0) {
                badge.textContent = data.count > 9 ? '9+' : data.count;
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }
    } catch(e) {
        console.error('loadUnreadCount error:', e);
    }
}

// Инициализация навигации
function initNavigation() {
    const navMenu = document.querySelector('.nav-menu');
    if (!navMenu) return;
    
    // Обновляем HTML с иконками
    navMenu.innerHTML = `
        <button class="nav-item active" data-page="feed">
            <i class="home-icon"></i> Лента
        </button>
        <button class="nav-item" data-page="global">
            <i class="explore-icon"></i> Всё
        </button>
        <button class="nav-item" data-page="search">
            <i class="explore-icon"></i> Поиск
        </button>
        <button class="nav-item" data-page="reels">
            <i class="reels-icon"></i> Reels
        </button>
        <button class="nav-item" data-page="direct">
            <i class="direct-icon"></i> Direct
            <span class="badge" id="direct-badge" style="display:none;"></span>
        </button>
        <button class="nav-item" data-page="notifications">
            <i class="notif-icon"></i> Уведомления
            <span class="badge" id="notif-badge" style="display:none;"></span>
        </button>
        <button class="nav-item" data-page="profile">
            <i class="profile-icon"></i> Профиль
        </button>
    `;
    
    // Привязываем события
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const page = btn.dataset.page;
            currentPage = page;
            
            document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            const targetPage = document.getElementById(`${page}-page`);
            if (targetPage) targetPage.classList.add('active');
            
            // Загружаем контент в зависимости от страницы
            if (page === 'feed' && typeof loadFeed === 'function') loadFeed();
            if (page === 'global' && typeof loadGlobalFeed === 'function') loadGlobalFeed();
            if (page === 'search' && typeof loadSearchSuggestions === 'function') loadSearchSuggestions();
            if (page === 'direct' && typeof loadDirectChats === 'function') loadDirectChats();
            if (page === 'notifications' && typeof loadNotifications === 'function') loadNotifications();
            if (page === 'profile' && typeof loadProfile === 'function') loadProfile(currentUser?.username);
        });
    });
}

// Загрузка сторис (заглушка)
async function loadStories() {
    // TODO: реализовать позже
    const container = document.getElementById('stories-container');
    if (container) {
        container.innerHTML = '<div class="stories">Скоро здесь будут сторис...</div>';
    }
}

// Выход
async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/';
}

// Эскейп HTML
function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// Загрузка уведомлений
async function loadNotifications() {
    try {
        const res = await fetch('/api/notifications');
        const data = await res.json();
        const container = document.getElementById('notifications-container');
        
        if (!container) return;
        
        if (!data.notifications || data.notifications.length === 0) {
            container.innerHTML = '<div class="empty-state"><span>❤️</span><p>Уведомлений пока нет</p></div>';
            return;
        }
        
        container.innerHTML = '';
        for (const notif of data.notifications) {
            const notifDiv = document.createElement('div');
            notifDiv.className = 'notification-item';
            
            let text = '';
            if (notif.type === 'like') text = '❤️ лайкнул(а) вашу публикацию';
            if (notif.type === 'comment') text = '💬 прокомментировал(а)';
            if (notif.type === 'follow') text = '👤 подписался(ась) на вас';
            if (notif.type === 'broadcast') text = '📢 ${escapeHtml(notif.message || "Рассылка от админа")}';
            
            notifDiv.innerHTML = `
                <div class="notif-avatar" onclick="goToProfile('${escapeHtml(notif.username)}')">${escapeHtml(notif.avatar)}</div>
                <div class="notif-content">
                    <div class="notif-name" onclick="goToProfile('${escapeHtml(notif.username)}')">${escapeHtml(notif.name)}</div>
                    <div class="notif-text">${text}</div>
                    <div class="notif-time">${formatTimeAgo(notif.created_at)}</div>
                </div>
            `;
            container.appendChild(notifDiv);
        }
        
        const badge = document.getElementById('notif-badge');
        if (badge) badge.style.display = 'none';
    } catch(e) {
        console.error('loadNotifications error:', e);
    }
}

// Форматирование времени
function formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    if (seconds < 60) return 'только что';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} мин`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ч`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} д`;
    return `${Math.floor(days / 7)} нед`;
}

// Инициализация
async function init() {
    console.log('Initializing Localy...');
    await loadCurrentUser();
    initNavigation();
    
    // Загружаем начальную страницу
    if (typeof loadFeed === 'function') await loadFeed();
    if (typeof loadStories === 'function') await loadStories();
    
    // Периодически проверяем уведомления
    setInterval(() => {
        if (currentPage === 'notifications') loadNotifications();
        loadUnreadCount();
    }, 30000);
    
    console.log('Localy initialized');
}

// Запуск
init();