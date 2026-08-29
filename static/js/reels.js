async function loadReels() {
    const res = await fetch('/api/reels/feed');
    const data = await res.json();
    const container = document.getElementById('reels-container');
    
    if (!data.reels || data.reels.length === 0) {
        container.innerHTML = '<div class="empty-state"><span>📱</span><p>Нет Reels. Скоро появятся!</p></div>';
        return;
    }
    
    container.innerHTML = '<div class="reels-grid">';
    for (const reel of data.reels) {
        container.innerHTML += `
            <div class="reel-item" onclick="openReel(${reel.id})">
                <div class="reel-placeholder">🎬</div>
                <div class="reel-info">
                    <div class="reel-avatar">${escapeHtml(reel.avatar)}</div>
                    <div class="reel-name">${escapeHtml(reel.name)}</div>
                </div>
            </div>
        `;
    }
    container.innerHTML += '</div>';
}

function openReel(id) {
    alert(`Reel ${id} - видео будет проигрываться`);
}