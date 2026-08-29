let currentPosition = null;

async function requestLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000
        });
    });
}

async function updatePresence() {
    if (!currentPosition) return;
    
    const visibleHours = document.getElementById('visible-hours')?.value || 1;
    const lookingStatus = document.querySelector('input[name="looking-status"]:checked')?.value || 'busy';
    const activity = document.getElementById('activity-select')?.value || '';
    const activityEmoji = document.getElementById('activity-emoji')?.value || '';
    const locationTag = document.getElementById('location-tag')?.value || '';
    
    await fetch('/api/presence/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            visible_hours: parseInt(visibleHours),
            lat: currentPosition.coords.latitude,
            lng: currentPosition.coords.longitude,
            location_tag: locationTag,
            activity: activity,
            activity_emoji: activityEmoji,
            looking_status: lookingStatus
        })
    });
}

async function loadNearby() {
    const container = document.getElementById('nearby-container');
    if (!container) return;
    
    if (!currentPosition) {
        try {
            currentPosition = await requestLocation();
            await updatePresence();
            setInterval(updatePresence, 55 * 60 * 1000);
        } catch(e) {
            container.innerHTML = `
                <div class="welcome-message">
                    <span>📍</span>
                    <p>Нужен доступ к геолокации</p>
                    <button onclick="location.reload()" class="btn-primary">Разрешить</button>
                </div>
            `;
            return;
        }
    }
    
    const res = await fetch(`/api/presence/nearby?lat=${currentPosition.coords.latitude}&lng=${currentPosition.coords.longitude}`);
    const data = await res.json();
    
    container.innerHTML = `
        <div class="nearby-controls">
            <div class="presence-settings">
                <label>👁️ Видим: 
                    <select id="visible-hours">
                        <option value="1">1 час</option>
                        <option value="3">3 часа</option>
                        <option value="6">6 часов</option>
                    </select>
                </label>
                <label><input type="radio" name="looking-status" value="looking"> 🔍 Ищу компанию</label>
                <label><input type="radio" name="looking-status" value="maybe"> 🤝 Может быть</label>
                <label><input type="radio" name="looking-status" value="busy" checked> 🚫 Не сейчас</label>
                <label>📍 <input type="text" id="location-tag" placeholder="Место"></label>
                <label>🎭 
                    <select id="activity-select">
                        <option value="">—</option>
                        <option value="слушает музыку">🎧 слушает музыку</option>
                        <option value="пьёт кофе">☕ пьёт кофе</option>
                        <option value="гуляет">🚶 гуляет</option>
                        <option value="работает">💼 работает</option>
                        <option value="учится">📚 учится</option>
                        <option value="ест">🍕 ест</option>
                    </select>
                </label>
                <button onclick="updatePresence()">🔄 Обновить</button>
            </div>
        </div>
        <div class="nearby-list">
            ${data.users.map(user => `
                <div class="nearby-card ${user.looking_status === 'looking' ? 'looking' : ''}">
                    <div class="nearby-avatar">${escapeHtml(user.avatar)}</div>
                    <div class="nearby-info">
                        <div class="nearby-name">${escapeHtml(user.name)} <span class="nearby-distance">${user.distance_km} км</span></div>
                        <div class="nearby-activity">${user.activity_emoji || ''} ${escapeHtml(user.activity || '—')}</div>
                        <div class="nearby-location">📍 ${escapeHtml(user.location_tag || 'рядом')}</div>
                    </div>
                    <button class="nearby-btn" onclick="goToProfile('${user.username}')">👤 Профиль</button>
                </div>
            `).join('')}
            ${data.users.length === 0 ? '<div class="welcome-message"><span>🧭</span><p>Никого рядом</p></div>' : ''}
        </div>
    `;
}