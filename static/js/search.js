let searchTimeout = null;

document.getElementById('search-users-input')?.addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
        searchUsers(e.target.value);
    }, 300);
});

async function searchUsers(query) {
    if (!query || query.length < 1) {
        document.getElementById('search-results').innerHTML = '';
        return;
    }
    
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    const container = document.getElementById('search-results');
    
    if (!data.users || data.users.length === 0) {
        container.innerHTML = '<div class="empty-state"><span>🔍</span><p>Ничего не найдено</p></div>';
        return;
    }
    
    container.innerHTML = '';
    for (const user of data.users) {
        const userDiv = document.createElement('div');
        userDiv.className = 'search-result-item';
        userDiv.innerHTML = `
            <div class="result-avatar">${escapeHtml(user.avatar)}</div>
            <div class="result-info">
                <div class="result-name">${escapeHtml(user.name)} ${user.is_verified ? '⛦' : ''}</div>
                <div class="result-username">@${escapeHtml(user.username)}</div>
            </div>
            <button class="result-follow-btn ${user.is_following ? 'following' : ''}" onclick="followFromSearch(${user.id}, this)">
                ${user.is_following ? 'Отписаться' : 'Подписаться'}
            </button>
        `;
        // Клик по аватарке или имени ведёт в профиль
        userDiv.querySelector('.result-info').addEventListener('click', () => {
            goToProfile(user.username);
        });
        userDiv.querySelector('.result-avatar').addEventListener('click', () => {
            goToProfile(user.username);
        });
        container.appendChild(userDiv);
    }
}

async function followFromSearch(userId, btn) {
    const res = await fetch('/api/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId })
    });
    const data = await res.json();
    
    if (data.followed) {
        btn.textContent = 'Отписаться';
        btn.classList.add('following');
    } else {
        btn.textContent = 'Подписаться';
        btn.classList.remove('following');
    }
}