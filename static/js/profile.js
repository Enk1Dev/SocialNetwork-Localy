let currentProfileUser = null;

// Загрузка профиля
async function loadProfile(username) {
    const container = document.getElementById('profile-container');
    if (!container) return;
    
    try {
        const userRes = await fetch(`/api/user/${username}`);
        if (!userRes.ok) {
            container.innerHTML = '<div class="empty-state"><span>⚠️</span><p>Пользователь не найден</p></div>';
            return;
        }
        
        const userData = await userRes.json();
        currentProfileUser = userData;
        
        const postsRes = await fetch(`/api/posts/user/${userData.id}`);
        const postsData = await postsRes.json();
        
        container.innerHTML = `
            <div class="profile-header">
                <div class="profile-avatar">
                    <span>${escapeHtml(userData.avatar)}</span>
                </div>
                <div class="profile-info">
                    <div class="profile-name-row">
                        <div class="profile-name">
                            ${escapeHtml(userData.name)}
                            ${userData.is_verified ? '<span class="verified-icon"></span>' : ''}
                        </div>
                    </div>
                    <div class="profile-username">@${escapeHtml(userData.username)}</div>
                    <div class="profile-bio">${escapeHtml(userData.bio || '—')}</div>
                    ${userData.website ? `<div class="profile-website"><a href="${escapeHtml(userData.website)}" target="_blank">${escapeHtml(userData.website)}</a></div>` : ''}
                    <div class="profile-stats">
                        <div class="stat" onclick="showFollowers(${userData.id}, '${escapeHtml(userData.name)}')">
                            <span class="stat-value">${userData.followers_count}</span> подписчиков
                        </div>
                        <div class="stat" onclick="showFollowing(${userData.id}, '${escapeHtml(userData.name)}')">
                            <span class="stat-value">${userData.following_count}</span> подписок
                        </div>
                        <div class="stat">
                            <span class="stat-value">${userData.posts_count}</span> публикаций
                        </div>
                    </div>
                    <div class="profile-actions">
                        ${userData.id !== currentUser?.id ? 
                            `<button class="follow-btn ${userData.is_following ? 'following' : ''}" onclick="toggleFollow(${userData.id}, this)">
                                <i class="follow-icon"></i>
                                ${userData.is_following ? 'Отписаться' : 'Подписаться'}
                            </button>
                            <button class="message-btn" onclick="openDirectChatFromProfile(${userData.id})">
                                <i class="message-icon"></i>
                                Написать
                            </button>` : 
                            `<button class="edit-profile-btn" onclick="editProfile()">
                                <i class="edit-icon"></i>
                                Редактировать профиль
                            </button>`
                        }
                    </div>
                </div>
            </div>
            <div class="profile-posts">
                <div class="posts-grid">
                    ${postsData.posts.map(post => `
                        <div class="post-grid-item" onclick="openPostModal(${post.id})">
                            ${post.image ? `<img src="data:image/jpeg;base64,${post.image}">` : 
                                          `<div class="post-grid-text">${escapeHtml(post.text?.slice(0, 50))}...</div>`}
                            <div class="post-grid-stats">
                                <span>❤️ ${post.likes_count}</span>
                                <span>💬 ${post.comments_count}</span>
                            </div>
                        </div>
                    `).join('')}
                    ${postsData.posts.length === 0 ? '<div class="empty-posts">Нет публикаций</div>' : ''}
                </div>
            </div>
        `;
    } catch(e) {
        console.error('loadProfile error:', e);
        container.innerHTML = '<div class="empty-state"><span>⚠️</span><p>Ошибка загрузки профиля</p></div>';
    }
}

// Показать подписчиков
async function showFollowers(userId, userName) {
    try {
        const res = await fetch(`/api/user/${userId}/followers`);
        const data = await res.json();
        
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px;">
                <div class="modal-header">
                    <h3>Подписчики • ${escapeHtml(userName)}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">✕</button>
                </div>
                <div class="modal-body" style="max-height: 500px; overflow-y: auto;">
                    ${data.followers.map(f => `
                        <div class="user-row" onclick="goToProfile('${f.username}')" style="display: flex; align-items: center; gap: 12px; padding: 12px; cursor: pointer; border-bottom: 1px solid #2A2A2A;">
                            <div style="font-size: 40px;">${escapeHtml(f.avatar)}</div>
                            <div>
                                <div><strong>${escapeHtml(f.name)}</strong> ${f.is_verified ? '<span class="verified-icon"></span>' : ''}</div>
                                <div style="color: #888;">@${escapeHtml(f.username)}</div>
                            </div>
                        </div>
                    `).join('')}
                    ${data.followers.length === 0 ? '<div style="text-align: center; padding: 40px;">Нет подписчиков</div>' : ''}
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } catch(e) {
        console.error('showFollowers error:', e);
    }
}

// Показать подписки
async function showFollowing(userId, userName) {
    try {
        const res = await fetch(`/api/user/${userId}/following`);
        const data = await res.json();
        
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 400px;">
                <div class="modal-header">
                    <h3>Подписки • ${escapeHtml(userName)}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">✕</button>
                </div>
                <div class="modal-body" style="max-height: 500px; overflow-y: auto;">
                    ${data.following.map(f => `
                        <div class="user-row" onclick="goToProfile('${f.username}')" style="display: flex; align-items: center; gap: 12px; padding: 12px; cursor: pointer; border-bottom: 1px solid #2A2A2A;">
                            <div style="font-size: 40px;">${escapeHtml(f.avatar)}</div>
                            <div>
                                <div><strong>${escapeHtml(f.name)}</strong> ${f.is_verified ? '<span class="verified-icon"></span>' : ''}</div>
                                <div style="color: #888;">@${escapeHtml(f.username)}</div>
                            </div>
                        </div>
                    `).join('')}
                    ${data.following.length === 0 ? '<div style="text-align: center; padding: 40px;">Нет подписок</div>' : ''}
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } catch(e) {
        console.error('showFollowing error:', e);
    }
}

// Подписка/отписка
async function toggleFollow(userId, btn) {
    try {
        const res = await fetch('/api/follow', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId })
        });
        const data = await res.json();
        
        if (data.followed) {
            btn.innerHTML = '<i class="follow-icon"></i> Отписаться';
            btn.classList.add('following');
        } else {
            btn.innerHTML = '<i class="follow-icon"></i> Подписаться';
            btn.classList.remove('following');
        }
        
        await loadProfile(currentProfileUser.username);
    } catch(e) {
        console.error('toggleFollow error:', e);
    }
}

// Редактирование профиля
function editProfile() {
    const newName = prompt('Введите имя:', currentProfileUser.name);
    const newBio = prompt('Введите информацию о себе:', currentProfileUser.bio);
    const newWebsite = prompt('Введите сайт:', currentProfileUser.website);
    
    if (newName && newName !== currentProfileUser.name) {
        fetch('/api/user/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName })
        });
    }
    if (newBio !== null && newBio !== currentProfileUser.bio) {
        fetch('/api/user/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bio: newBio })
        });
    }
    if (newWebsite !== null && newWebsite !== currentProfileUser.website) {
        fetch('/api/user/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ website: newWebsite })
        });
    }
    
    setTimeout(() => {
        loadProfile(currentProfileUser.username);
        if (typeof loadCurrentUser === 'function') loadCurrentUser();
    }, 500);
}

// Открыть Direct чат из профиля
function openDirectChatFromProfile(userId) {
    if (!userId) {
        console.error('No userId');
        alert('Ошибка: не удалось открыть чат');
        return;
    }
    
    const directBtn = document.querySelector('.nav-item[data-page="direct"]');
    if (directBtn) directBtn.click();
    
    setTimeout(() => {
        if (typeof openDirectChatUser === 'function') {
            openDirectChatUser(userId);
        } else {
            console.error('openDirectChatUser not defined');
            alert('Ошибка: функция чата не загружена');
        }
    }, 500);
}

function openPostModal(postId) {
    alert(`Пост ${postId} — будет открыт в модалке`);
}