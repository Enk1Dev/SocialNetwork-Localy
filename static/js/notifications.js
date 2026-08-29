async function loadNotifications() {
    const res = await fetch('/api/notifications');
    const data = await res.json();
    const container = document.getElementById('notifications-container');
    
    if (!data.notifications || data.notifications.length === 0) {
        container.innerHTML = '<div class="empty-state"><span>❤️</span><p>Уведомлений пока нет</p></div>';
        return;
    }
    
    container.innerHTML = '';
    for (const notif of data.notifications) {
        const notifDiv = document.createElement('div');
        notifDiv.className = 'notification-item';
        
        let text = '';
        if (notif.type === 'like') text = `❤️ лайкнул(а) вашу публикацию`;
        if (notif.type === 'comment') text = `💬 прокомментировал(а): "${escapeHtml(notif.comment?.slice(0, 50))}"`;
        if (notif.type === 'follow') text = `👤 подписался(ась) на вас`;
        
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
    
    document.getElementById('notif-badge').style.display = 'none';
}