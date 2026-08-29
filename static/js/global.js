// Глобальная лента (все посты)
async function loadGlobalFeed() {
    const res = await fetch('/api/posts/global');
    const data = await res.json();
    const container = document.getElementById('global-feed-container');
    
    if (!data.posts || data.posts.length === 0) {
        container.innerHTML = '<div class="empty-state"><span>🌍</span><p>Пока нет постов. Будь первым!</p></div>';
        return;
    }
    
    container.innerHTML = '';
    for (const post of data.posts) {
        container.appendChild(createPostElement(post));
    }
}

// Переопределяем createPostElement для глобальной ленты (та же функция, что в feed.js)
// Добавляем возможность перехода в профиль по клику