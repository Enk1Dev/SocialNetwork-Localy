async function loadStories() {
    const res = await fetch('/api/stories/feed');
    const data = await res.json();
    const container = document.getElementById('stories-container');
    
    if (!data.stories || data.stories.length === 0) {
        container.innerHTML = '';
        return;
    }
    
    container.innerHTML = '<div class="stories">';
    for (const story of data.stories) {
        container.innerHTML += `
            <div class="story-item" onclick="openStory(${story.id}, '${escapeHtml(story.image)}', '${escapeHtml(story.text)}', '${escapeHtml(story.name)}', '${escapeHtml(story.avatar)}')">
                <div class="story-avatar">${escapeHtml(story.avatar)}</div>
                <div class="story-name">${escapeHtml(story.name)}</div>
            </div>
        `;
    }
    container.innerHTML += '</div>';
}

function openStory(id, image, text, name, avatar) {
    const modal = document.getElementById('story-modal');
    document.getElementById('story-image').innerHTML = image ? `<img src="data:image/jpeg;base64,${image}">` : `<div class="story-placeholder">📖</div>`;
    document.getElementById('story-text').innerHTML = `<div class="story-author">${escapeHtml(avatar)} ${escapeHtml(name)}</div><p>${escapeHtml(text)}</p>`;
    modal.style.display = 'flex';
    
    // Автоматическое закрытие через 10 секунд
    setTimeout(() => closeStoryModal(), 10000);
}

function closeStoryModal() {
    document.getElementById('story-modal').style.display = 'none';
}