// ========== DIRECT ==========
let currentDialogUser = null;
let messagesInterval = null;
let typingTimeout = null;
let currentMessageEditId = null;

// Загрузка списка диалогов
async function loadDialogs() {
    try {
        const res = await fetch('/api/dialogs');
        const data = await res.json();
        const container = document.getElementById('dialogs-list');
        
        if (!container) return;
        
        if (!data.dialogs || data.dialogs.length === 0) {
            container.innerHTML = '<div class="empty-state"><span>💬</span><p>Нет чатов. Напишите кому-нибудь!</p></div>';
            return;
        }
        
        container.innerHTML = '';
        for (const dialog of data.dialogs) {
            const other = dialog.other_user;
            const isActive = currentDialogUser && currentDialogUser.id === other.id;
            const dialogDiv = document.createElement('div');
            dialogDiv.className = `dialog-item ${isActive ? 'active' : ''}`;
            dialogDiv.dataset.userId = other.id;
            dialogDiv.innerHTML = `
                <div class="dialog-avatar">
                    <span>${escapeHtml(other.avatar)}</span>
                    ${other.is_online ? '<span class="online-indicator"></span>' : ''}
                </div>
                <div class="dialog-info">
                    <div class="dialog-name">
                        ${escapeHtml(other.name)} ${other.is_verified ? '<span class="verified-icon"></span>' : ''}
                    </div>
                    <div class="dialog-last-message">${escapeHtml(dialog.last_message || '')}</div>
                </div>
                <div class="dialog-time">${formatTimeAgo(dialog.last_message_time)}</div>
                ${dialog.unread > 0 ? `<div class="unread-badge">${dialog.unread > 9 ? '9+' : dialog.unread}</div>` : ''}
            `;
            dialogDiv.onclick = () => openDialog(other.id);
            container.appendChild(dialogDiv);
        }
    } catch(e) {
        console.error('loadDialogs error:', e);
    }
}

// Открыть диалог
async function openDialog(userId) {
    try {
        // Получаем информацию о пользователе
        const userRes = await fetch(`/api/user/${userId}`);
        const user = await userRes.json();
        
        currentDialogUser = user;
        
        // Обновляем заголовок чата
        const header = document.getElementById('chat-header');
        header.innerHTML = `
            <div class="chat-avatar">
                <span>${escapeHtml(user.avatar)}</span>
                ${user.is_online ? '<span class="online-indicator"></span>' : ''}
            </div>
            <div class="chat-info">
                <div class="chat-name">
                    ${escapeHtml(user.name)} ${user.is_verified ? '<span class="verified-icon"></span>' : ''}
                </div>
                <div class="chat-status" id="chat-status">
                    ${user.is_online ? '🟢 Онлайн' : '● Не в сети'}
                </div>
            </div>
        `;
        
        // Показываем окно чата
        document.getElementById('chat-view').style.display = 'flex';
        document.getElementById('empty-chat').style.display = 'none';
        
        // Загружаем сообщения
        await loadMessages(userId);
        
        // Запускаем polling для новых сообщений
        if (messagesInterval) clearInterval(messagesInterval);
        messagesInterval = setInterval(() => {
            if (currentDialogUser) loadMessages(currentDialogUser.id, true);
        }, 2000);
        
        // Отмечаем диалог как активный в списке
        highlightActiveDialog(userId);
        
    } catch(e) {
        console.error('openDialog error:', e);
    }
}

// Загрузка сообщений
async function loadMessages(userId, silent = false) {
    try {
        const res = await fetch(`/api/messages/${userId}`);
        const data = await res.json();
        const container = document.getElementById('messages-area');
        
        if (!container) return;
        
        const oldCount = container.children.length;
        
        if (!silent) container.innerHTML = '';
        
        for (const msg of data.messages) {
            const isOwn = msg.from_id === currentUser?.id;
            // Проверяем, есть ли уже такое сообщение
            const existing = !silent ? null : document.querySelector(`.message[data-id="${msg.id}"]`);
            if (!existing) {
                addMessageToChat(msg, isOwn);
            }
        }
        
        if (container.children.length !== oldCount) {
            scrollToBottom();
        }
        
        // Помечаем сообщения как прочитанные
        await markMessagesAsRead(userId);
        
    } catch(e) {
        console.error('loadMessages error:', e);
    }
}

// Добавление сообщения в чат
function addMessageToChat(msg, isOwn) {
    const container = document.getElementById('messages-area');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isOwn ? 'message-own' : 'message-other'}`;
    messageDiv.dataset.id = msg.id;
    
    const time = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
        <div class="message-bubble">
            ${msg.sticker ? `<div class="message-sticker" style="font-size: 48px;">${escapeHtml(msg.sticker)}</div>` : 
                            `<div class="message-text">${escapeHtml(msg.text)}</div>`}
            <div class="message-meta">
                <span class="message-time">${time}</span>
                ${isOwn ? `<span class="read-status ${msg.is_read ? 'double' : ''}"></span>` : ''}
                ${msg.is_edited ? '<span class="edited-indicator">✎</span>' : ''}
            </div>
        </div>
    `;
    
    // Контекстное меню для редактирования/удаления
    if (isOwn) {
        messageDiv.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showMessageActions(msg.id, msg.text, messageDiv);
        });
    }
    
    container.appendChild(messageDiv);
    scrollToBottom();
}

// Показать меню действий с сообщением
function showMessageActions(msgId, currentText, messageDiv) {
    const action = prompt('Редактировать сообщение? (введите новый текст или отмена)', currentText);
    if (action && action !== currentText) {
        editMessage(msgId, action);
    } else if (action === null) {
        if (confirm('Удалить сообщение?')) {
            deleteMessage(msgId, messageDiv);
        }
    }
}

// Редактирование сообщения
async function editMessage(msgId, newText) {
    try {
        const res = await fetch('/api/messages/edit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message_id: msgId, text: newText })
        });
        if (res.ok) {
            const msgDiv = document.querySelector(`.message[data-id="${msgId}"]`);
            if (msgDiv) {
                const textDiv = msgDiv.querySelector('.message-text');
                if (textDiv) textDiv.innerHTML = escapeHtml(newText);
                const metaDiv = msgDiv.querySelector('.message-meta');
                if (metaDiv && !metaDiv.innerHTML.includes('✎')) {
                    metaDiv.innerHTML += ' <span class="edited-indicator">✎</span>';
                }
            }
        }
    } catch(e) {
        console.error('editMessage error:', e);
    }
}

// Удаление сообщения
async function deleteMessage(msgId, messageDiv) {
    try {
        const res = await fetch('/api/messages/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message_id: msgId })
        });
        if (res.ok && messageDiv) {
            messageDiv.remove();
        }
    } catch(e) {
        console.error('deleteMessage error:', e);
    }
}

// Отправка сообщения
async function sendMessage() {
    const input = document.getElementById('message-input');
    const text = input.value.trim();
    
    if (!text || !currentDialogUser) return;
    
    try {
        const res = await fetch('/api/messages/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to_user_id: currentDialogUser.id, text: text })
        });
        
        if (res.ok) {
            input.value = '';
            // WebSocket сообщит о новом сообщении
        }
    } catch(e) {
        console.error('sendMessage error:', e);
    }
}

// Отправка стикера
async function sendSticker(sticker) {
    if (!currentDialogUser) return;
    
    try {
        await fetch('/api/messages/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to_user_id: currentDialogUser.id, sticker: sticker })
        });
        toggleStickerPanel();
    } catch(e) {
        console.error('sendSticker error:', e);
    }
}

// Отметить сообщения как прочитанные
async function markMessagesAsRead(userId) {
    try {
        await fetch(`/api/messages/read/${userId}`, { method: 'POST' });
    } catch(e) {
        console.error('markMessagesAsRead error:', e);
    }
}

// Индикатор печати
function sendTyping(isTyping) {
    if (!currentDialogUser) return;
    if (socket) {
        socket.emit('typing', { to_user_id: currentDialogUser.id, is_typing: isTyping });
    }
}

// Панель стикеров
function toggleStickerPanel() {
    let panel = document.getElementById('sticker-panel');
    if (panel && panel.style.display === 'grid') {
        panel.style.display = 'none';
        return;
    }
    
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'sticker-panel';
        panel.className = 'sticker-panel';
        document.body.appendChild(panel);
    }
    
    const stickers = ['😀','😃','😄','😁','😅','😂','🤣','😊','😇','🙂','🙃','😉','😌','😍','🥰','😘','😗','😙','😚','😋','😛','😝','😜','🤪','🤨','🧐','🤓','😎','🤩','🥳','😏','😒','😞','😔','😟','😕','🙁','☹️','😣','😖','😫','😩','🥺','😢','😭','😤','😠','😡','🤬','🤯','😳','🥵','🥶','😱','😨','😰','😥','😓','🤗','🤔','🤭','🤫','🤥','😶','😐','😑','😬','🙄'];
    
    panel.innerHTML = '';
    for (const sticker of stickers.slice(0, 30)) {
        const stickerDiv = document.createElement('div');
        stickerDiv.className = 'sticker';
        stickerDiv.textContent = sticker;
        stickerDiv.onclick = () => sendSticker(sticker);
        panel.appendChild(stickerDiv);
    }
    
    panel.style.display = 'grid';
}

// Подсветка активного диалога
function highlightActiveDialog(userId) {
    document.querySelectorAll('.dialog-item').forEach(item => {
        if (item.dataset.userId == userId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

// Форматирование времени
function formatTimeAgo(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return 'только что';
    if (diff < 3600) return `${Math.floor(diff / 60)} мин`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} ч`;
    return `${Math.floor(diff / 86400)} д`;
}

// Веб-сокет события
function initDirectSocket() {
    if (!socket) return;
    
    socket.on('new_message', (msg) => {
        if (currentDialogUser && (msg.from_id === currentDialogUser.id || msg.to_id === currentDialogUser.id)) {
            const isOwn = msg.from_id === currentUser?.id;
            addMessageToChat(msg, isOwn);
        }
        loadDialogs();
    });
    
    socket.on('message_read', (data) => {
        if (currentDialogUser && data.from_id === currentDialogUser.id) {
            const messages = document.querySelectorAll('.message-own .read-status');
            messages.forEach(status => {
                status.classList.add('double');
            });
        }
    });
    
    socket.on('typing', (data) => {
        if (currentDialogUser && data.from_id === currentDialogUser.id) {
            const statusDiv = document.getElementById('chat-status');
            if (statusDiv) {
                if (data.is_typing) {
                    statusDiv.innerHTML = '<span class="typing-status">✏️ печатает...</span>';
                } else {
                    statusDiv.innerHTML = currentDialogUser.is_online ? '🟢 Онлайн' : '● Не в сети';
                }
            }
        }
    });
}

// Привязка UI событий
document.getElementById('send-btn')?.addEventListener('click', sendMessage);
document.getElementById('message-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});
document.getElementById('message-input')?.addEventListener('input', () => {
    sendTyping(true);
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => sendTyping(false), 1000);
});
document.getElementById('sticker-btn')?.addEventListener('click', toggleStickerPanel);
document.getElementById('close-chat')?.addEventListener('click', () => {
    currentDialogUser = null;
    document.getElementById('chat-view').style.display = 'none';
    document.getElementById('empty-chat').style.display = 'flex';
    if (messagesInterval) clearInterval(messagesInterval);
});

// Загрузка диалогов при инициализации
async function initDirect() {
    await loadDialogs();
    initDirectSocket();
}

// Запускаем при загрузке страницы
if (document.getElementById('dialogs-list')) {
    initDirect();
}