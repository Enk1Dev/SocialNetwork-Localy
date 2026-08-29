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

// Создание элемента поста
function createPostElement(post) {
    const div = document.createElement('div');
    div.className = 'post';
    div.dataset.postId = post.id;
    
    const timeAgo = formatTimeAgo(post.created_at);
    
    div.innerHTML = `
        <div class="post-header">
            <div class="post-avatar" onclick="goToProfile('${escapeHtml(post.username)}')">${escapeHtml(post.avatar)}</div>
            <div class="post-author">
                <div class="post-name" onclick="goToProfile('${escapeHtml(post.username)}')">
                    ${escapeHtml(post.name)} ${post.is_verified ? '<span class="verified-icon"></span>' : ''}
                </div>
                <div class="post-location">${escapeHtml(post.location || '')}</div>
            </div>
            <div class="post-time">${timeAgo}</div>
        </div>
        ${post.image ? `<div class="post-image"><img src="data:image/jpeg;base64,${post.image}" onclick="openImageModal(this.src)"></div>` : ''}
        <div class="post-text">${escapeHtml(post.text)}</div>
        <div class="post-actions">
            <button class="like-btn" onclick="toggleLike(${post.id}, this)">
                <i class="like-icon ${post.is_liked ? 'active' : ''}"></i>
                <span class="likes-count">${post.likes_count || 0}</span>
            </button>
            <button class="comment-btn" onclick="openComments(${post.id})">
                <i class="comment-icon"></i>
                <span class="comments-count">${post.comments_count || 0}</span>
            </button>
            <button class="save-btn" onclick="toggleSave(${post.id}, this)">
                <i class="save-icon"></i>
            </button>
        </div>
    `;
    
    return div;
}

// Загрузка ленты
async function loadFeed() {
    const res = await fetch('/api/posts/feed');
    const data = await res.json();
    const container = document.getElementById('feed-container');
    
    if (!container) return;
    
    if (!data.posts || data.posts.length === 0) {
        container.innerHTML = '<div class="empty-state"><span>🏠</span><p>Нет постов от подписок. Подпишись на кого-нибудь!</p></div>';
        return;
    }
    
    container.innerHTML = '';
    for (const post of data.posts) {
        container.appendChild(createPostElement(post));
    }
}

// Загрузка глобальной ленты
async function loadGlobalFeed() {
    const res = await fetch('/api/posts/global');
    const data = await res.json();
    const container = document.getElementById('global-feed-container');
    
    if (!container) return;
    
    if (!data.posts || data.posts.length === 0) {
        container.innerHTML = '<div class="empty-state"><span>🌍</span><p>Пока нет постов. Будь первым!</p></div>';
        return;
    }
    
    container.innerHTML = '';
    for (const post of data.posts) {
        container.appendChild(createPostElement(post));
    }
}

// Лайк
async function toggleLike(postId, btn) {
    const res = await fetch('/api/posts/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: postId })
    });
    const data = await res.json();
    
    const icon = btn.querySelector('.like-icon');
    const likesSpan = btn.querySelector('.likes-count');
    let likes = parseInt(likesSpan.textContent);
    
    if (data.liked) {
        icon.classList.add('active');
        likesSpan.textContent = likes + 1;
    } else {
        icon.classList.remove('active');
        likesSpan.textContent = likes - 1;
    }
}

// Сохранение поста
async function toggleSave(postId, btn) {
    const res = await fetch('/api/posts/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: postId })
    });
    const data = await res.json();
    const icon = btn.querySelector('.save-icon');
    if (data.saved) {
        icon.classList.add('active');
    } else {
        icon.classList.remove('active');
    }
}

// Комментарии
let currentPostId = null;

async function openComments(postId) {
    currentPostId = postId;
    const modal = document.getElementById('comments-modal');
    const list = document.getElementById('comments-list');
    
    const res = await fetch(`/api/posts/comments/${postId}`);
    const data = await res.json();
    
    if (!list) return;
    list.innerHTML = '';
    
    if (data.comments && data.comments.length > 0) {
        for (const comment of data.comments) {
            const commentDiv = document.createElement('div');
            commentDiv.className = 'comment-item';
            commentDiv.innerHTML = `
                <div class="comment-avatar" onclick="goToProfile('${escapeHtml(comment.username)}')">${escapeHtml(comment.avatar)}</div>
                <div class="comment-content">
                    <div class="comment-author">
                        <span class="comment-name" onclick="goToProfile('${escapeHtml(comment.username)}')">${escapeHtml(comment.name)}</span>
                        <span class="comment-username">@${escapeHtml(comment.username)}</span>
                    </div>
                    <div class="comment-text">${escapeHtml(comment.text)}</div>
                </div>
            `;
            list.appendChild(commentDiv);
        }
    } else {
        list.innerHTML = '<div class="no-comments">Пока нет комментариев. Будь первым!</div>';
    }
    
    if (modal) modal.style.display = 'flex';
}

async function sendComment() {
    const input = document.getElementById('comment-text');
    const text = input?.value.trim();
    if (!text || !currentPostId) return;
    
    await fetch('/api/posts/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: currentPostId, text })
    });
    
    if (input) input.value = '';
    await openComments(currentPostId);
    await loadFeed();
    if (document.getElementById('global-feed-container')?.innerHTML) await loadGlobalFeed();
}

function closeCommentsModal() {
    const modal = document.getElementById('comments-modal');
    if (modal) modal.style.display = 'none';
    currentPostId = null;
}

function openImageModal(src) {
    const modal = document.createElement('div');
    modal.className = 'image-modal';
    modal.innerHTML = `<div class="image-modal-content"><img src="${src}"><button onclick="this.parentElement.parentElement.remove()">✕</button></div>`;
    document.body.appendChild(modal);
}

function goToProfile(username) {
    const profileBtn = document.querySelector('.nav-item[data-page="profile"]');
    if (profileBtn) profileBtn.click();
    setTimeout(() => {
        if (typeof loadProfile === 'function') loadProfile(username);
    }, 100);
}

function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

document.getElementById('send-comment-btn')?.addEventListener('click', sendComment);
document.getElementById('comment-text')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendComment();
});