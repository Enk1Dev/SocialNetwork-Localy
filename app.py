from flask import Flask, request, session, jsonify, render_template, redirect, url_for
from flask_cors import CORS
import hashlib
import secrets
from datetime import datetime, timedelta
import os
import base64
from PIL import Image
import io
import sqlite3

app = Flask(__name__, static_folder='static', static_url_path='/static')
app.secret_key = secrets.token_hex(32)
CORS(app)

DB_PATH = "localy.db"

# ========== БАЗА ДАННЫХ ==========
def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Пользователи
    c.execute('''CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        avatar TEXT DEFAULT '🐱',
        bio TEXT DEFAULT '',
        website TEXT DEFAULT '',
        is_verified INTEGER DEFAULT 0,
        is_private INTEGER DEFAULT 0,
        is_admin INTEGER DEFAULT 0,
        is_banned INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Посты
    c.execute('''CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        image TEXT,
        text TEXT,
        location TEXT,
        likes_count INTEGER DEFAULT 0,
        comments_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Лайки
    c.execute('''CREATE TABLE IF NOT EXISTS likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(post_id, user_id)
    )''')
    
    # Комментарии
    c.execute('''CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Подписки
    c.execute('''CREATE TABLE IF NOT EXISTS follows (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        follower_id INTEGER NOT NULL,
        following_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(follower_id, following_id)
    )''')
    
    # Сохранённые посты
    c.execute('''CREATE TABLE IF NOT EXISTS saved_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        post_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, post_id)
    )''')
    
    # Сторис
    c.execute('''CREATE TABLE IF NOT EXISTS stories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        name TEXT NOT NULL,
        avatar TEXT NOT NULL,
        image TEXT,
        text TEXT,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Direct сообщения (ИСПРАВЛЕНО - добавлено поле sticker)
    c.execute('''CREATE TABLE IF NOT EXISTS direct_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        from_user_id INTEGER NOT NULL,
        to_user_id INTEGER NOT NULL,
        text TEXT,
        sticker TEXT,
        is_read INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Direct чаты (ИСПРАВЛЕНО)
    c.execute('''CREATE TABLE IF NOT EXISTS direct_chats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user1_id INTEGER NOT NULL,
        user2_id INTEGER NOT NULL,
        last_message TEXT,
        last_message_time TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user1_id, user2_id)
    )''')
    
    # Уведомления
    c.execute('''CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        from_user_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        post_id INTEGER,
        is_read INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Админ по умолчанию
    admin_pass = hashlib.sha256("admin123".encode()).hexdigest()
    c.execute("SELECT * FROM users WHERE username = 'admin'")
    if not c.fetchone():
        c.execute("INSERT INTO users (username, password, name, avatar, is_admin, is_verified) VALUES (?, ?, ?, ?, ?, ?)",
                  ("admin", admin_pass, "Localy Admin", "👑", 1, 1))
    
    conn.commit()
    conn.close()

init_db()

# ========== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ==========
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def get_user_by_id(user_id):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, username, name, avatar, bio, website, is_verified, is_private, is_admin, is_banned FROM users WHERE id = ?", (user_id,))
    row = c.fetchone()
    conn.close()
    if row:
        return {"id": row[0], "username": row[1], "name": row[2], "avatar": row[3], "bio": row[4], "website": row[5], "is_verified": row[6], "is_private": row[7], "is_admin": row[8], "is_banned": row[9]}
    return None

def get_user_by_username(username):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, username, password, name, avatar, bio, website, is_verified, is_private, is_admin, is_banned FROM users WHERE username = ?", (username,))
    row = c.fetchone()
    conn.close()
    if row:
        return {"id": row[0], "username": row[1], "password": row[2], "name": row[3], "avatar": row[4], "bio": row[5], "website": row[6], "is_verified": row[7], "is_private": row[8], "is_admin": row[9], "is_banned": row[10]}
    return None

def is_following(follower_id, following_id):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT * FROM follows WHERE follower_id = ? AND following_id = ?", (follower_id, following_id))
    exists = c.fetchone() is not None
    conn.close()
    return exists

# ========== АВТОРИЗАЦИЯ ==========
@app.route('/')
def index():
    if 'user_id' in session:
        user = get_user_by_id(session['user_id'])
        if user and user.get('is_admin'):
            return render_template('index.html')
        return render_template('index.html')
    return render_template('auth.html')

@app.route('/admin')
def admin_panel():
    if 'user_id' not in session:
        return redirect('/')
    user = get_user_by_id(session['user_id'])
    if not user or not user.get('is_admin'):
        return redirect('/')
    return render_template('admin.html')

@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    name = data.get('name')
    
    if get_user_by_username(username):
        return jsonify({'success': False, 'error': 'Username exists'})
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO users (username, password, name) VALUES (?, ?, ?)",
              (username, hash_password(password), name))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    user = get_user_by_username(username)
    if not user or user['password'] != hash_password(password):
        return jsonify({'success': False, 'error': 'Invalid credentials'})
    if user['is_banned']:
        return jsonify({'success': False, 'error': 'You are banned'})
    
    session['user_id'] = user['id']
    session['username'] = user['username']
    session['name'] = user['name']
    session['avatar'] = user['avatar']
    session['is_admin'] = user.get('is_admin', False)
    
    return jsonify({'success': True, 'is_admin': user.get('is_admin', False)})

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'success': True})

@app.route('/api/current_user')
def current_user():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    user = get_user_by_id(session['user_id'])
    return jsonify({
        'id': user['id'], 'username': user['username'], 'name': user['name'],
        'avatar': user['avatar'], 'bio': user.get('bio', ''), 'website': user.get('website', ''),
        'is_verified': user.get('is_verified', False), 'is_admin': user.get('is_admin', False)
    })

@app.route('/api/user/<username>')
def get_user_profile(username):
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    user = get_user_by_username(username)
    if not user:
        return jsonify({'error': 'User not found'}, 404)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM posts WHERE user_id = ?", (user['id'],))
    posts_count = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM follows WHERE follower_id = ?", (user['id'],))
    following_count = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM follows WHERE following_id = ?", (user['id'],))
    followers_count = c.fetchone()[0]
    c.execute("SELECT * FROM follows WHERE follower_id = ? AND following_id = ?", (session['user_id'], user['id']))
    is_following = c.fetchone() is not None
    conn.close()
    
    return jsonify({
        'id': user['id'], 'username': user['username'], 'name': user['name'],
        'avatar': user['avatar'], 'bio': user.get('bio', ''), 'website': user.get('website', ''),
        'is_verified': user.get('is_verified', False), 'is_private': user.get('is_private', False),
        'posts_count': posts_count, 'followers_count': followers_count, 'following_count': following_count,
        'is_following': is_following if session['user_id'] != user['id'] else False
    })

@app.route('/api/user/update', methods=['POST'])
def update_user():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    data = request.json
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    if 'bio' in data:
        c.execute("UPDATE users SET bio = ? WHERE id = ?", (data['bio'], session['user_id']))
    if 'name' in data:
        c.execute("UPDATE users SET name = ? WHERE id = ?", (data['name'], session['user_id']))
    if 'website' in data:
        c.execute("UPDATE users SET website = ? WHERE id = ?", (data['website'], session['user_id']))
    if 'avatar' in data:
        c.execute("UPDATE users SET avatar = ? WHERE id = ?", (data['avatar'], session['user_id']))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

# ========== ПОСТЫ ==========
@app.route('/api/posts/create', methods=['POST'])
def create_post():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    text = request.form.get('text', '')
    location = request.form.get('location', '')
    image_file = request.files.get('image')
    
    image_base64 = None
    if image_file:
        img = Image.open(image_file)
        max_size = (1080, 1080)
        img.thumbnail(max_size, Image.Resampling.LANCZOS)
        buffer = io.BytesIO()
        img.save(buffer, format='JPEG', quality=85)
        image_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
    
    user = get_user_by_id(session['user_id'])
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO posts (user_id, username, name, avatar, image, text, location) VALUES (?, ?, ?, ?, ?, ?, ?)",
              (user['id'], user['username'], user['name'], user['avatar'], image_base64, text, location))
    post_id = c.lastrowid
    conn.commit()
    conn.close()
    
    return jsonify({'success': True, 'post_id': post_id})

@app.route('/api/posts/feed')
def get_feed():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''
        SELECT p.* FROM posts p
        LEFT JOIN follows f ON p.user_id = f.following_id
        WHERE f.follower_id = ? OR p.user_id = ?
        GROUP BY p.id
        ORDER BY p.created_at DESC
        LIMIT 50
    ''', (session['user_id'], session['user_id']))
    rows = c.fetchall()
    posts = []
    for r in rows:
        c.execute("SELECT * FROM likes WHERE post_id = ? AND user_id = ?", (r[0], session['user_id']))
        is_liked = c.fetchone() is not None
        posts.append({
            "id": r[0], "user_id": r[1], "username": r[2], "name": r[3], "avatar": r[4],
            "image": r[5], "text": r[6], "location": r[7], "likes_count": r[8], "comments_count": r[9],
            "created_at": r[10], "is_liked": is_liked,
            "is_verified": get_user_by_id(r[1])['is_verified'] if get_user_by_id(r[1]) else False
        })
    conn.close()
    return jsonify({'posts': posts})

@app.route('/api/posts/global')
def get_global_posts():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('SELECT * FROM posts ORDER BY created_at DESC LIMIT 50')
    rows = c.fetchall()
    posts = []
    for r in rows:
        c.execute("SELECT * FROM likes WHERE post_id = ? AND user_id = ?", (r[0], session['user_id']))
        is_liked = c.fetchone() is not None
        posts.append({
            "id": r[0], "user_id": r[1], "username": r[2], "name": r[3], "avatar": r[4],
            "image": r[5], "text": r[6], "location": r[7], "likes_count": r[8], "comments_count": r[9],
            "created_at": r[10], "is_liked": is_liked,
            "is_verified": get_user_by_id(r[1])['is_verified'] if get_user_by_id(r[1]) else False
        })
    conn.close()
    return jsonify({'posts': posts})

@app.route('/api/posts/user/<int:user_id>')
def get_user_posts(user_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", (user_id,))
    rows = c.fetchall()
    posts = []
    for r in rows:
        c.execute("SELECT * FROM likes WHERE post_id = ? AND user_id = ?", (r[0], session['user_id']))
        is_liked = c.fetchone() is not None
        posts.append({
            "id": r[0], "user_id": r[1], "username": r[2], "name": r[3], "avatar": r[4],
            "image": r[5], "text": r[6], "location": r[7], "likes_count": r[8], "comments_count": r[9],
            "created_at": r[10], "is_liked": is_liked
        })
    conn.close()
    return jsonify({'posts': posts})

@app.route('/api/posts/like', methods=['POST'])
def like_post():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    data = request.json
    post_id = data.get('post_id')
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT * FROM likes WHERE post_id = ? AND user_id = ?", (post_id, session['user_id']))
    exists = c.fetchone()
    
    if exists:
        c.execute("DELETE FROM likes WHERE post_id = ? AND user_id = ?", (post_id, session['user_id']))
        c.execute("UPDATE posts SET likes_count = likes_count - 1 WHERE id = ?", (post_id,))
        liked = False
    else:
        c.execute("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", (post_id, session['user_id']))
        c.execute("UPDATE posts SET likes_count = likes_count + 1 WHERE id = ?", (post_id,))
        liked = True
        
        c.execute("SELECT user_id FROM posts WHERE id = ?", (post_id,))
        post_owner = c.fetchone()
        if post_owner and post_owner[0] != session['user_id']:
            c.execute("INSERT INTO notifications (user_id, from_user_id, type, post_id) VALUES (?, ?, 'like', ?)",
                      (post_owner[0], session['user_id'], post_id))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'liked': liked})

@app.route('/api/posts/comment', methods=['POST'])
def comment_post():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    data = request.json
    post_id = data.get('post_id')
    text = data.get('text')
    
    user = get_user_by_id(session['user_id'])
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("INSERT INTO comments (post_id, user_id, username, name, avatar, text) VALUES (?, ?, ?, ?, ?, ?)",
              (post_id, user['id'], user['username'], user['name'], user['avatar'], text))
    c.execute("UPDATE posts SET comments_count = comments_count + 1 WHERE id = ?", (post_id,))
    
    c.execute("SELECT user_id FROM posts WHERE id = ?", (post_id,))
    post_owner = c.fetchone()
    if post_owner and post_owner[0] != session['user_id']:
        c.execute("INSERT INTO notifications (user_id, from_user_id, type, post_id) VALUES (?, ?, 'comment', ?)",
                  (post_owner[0], session['user_id'], post_id))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/posts/comments/<int:post_id>')
def get_comments(post_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, user_id, username, name, avatar, text, created_at FROM comments WHERE post_id = ? ORDER BY created_at ASC LIMIT 50", (post_id,))
    rows = c.fetchall()
    conn.close()
    
    comments = [{"id": r[0], "user_id": r[1], "username": r[2], "name": r[3], "avatar": r[4], "text": r[5], "created_at": r[6]} for r in rows]
    return jsonify({'comments': comments})

@app.route('/api/posts/save', methods=['POST'])
def save_post():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    data = request.json
    post_id = data.get('post_id')
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT * FROM saved_posts WHERE user_id = ? AND post_id = ?", (session['user_id'], post_id))
    exists = c.fetchone()
    
    if exists:
        c.execute("DELETE FROM saved_posts WHERE user_id = ? AND post_id = ?", (session['user_id'], post_id))
        saved = False
    else:
        c.execute("INSERT INTO saved_posts (user_id, post_id) VALUES (?, ?)", (session['user_id'], post_id))
        saved = True
    
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'saved': saved})

# ========== ПОДПИСКИ ==========
@app.route('/api/follow', methods=['POST'])
def follow_user():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    data = request.json
    following_id = data.get('user_id')
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT * FROM follows WHERE follower_id = ? AND following_id = ?", (session['user_id'], following_id))
    exists = c.fetchone()
    
    if exists:
        c.execute("DELETE FROM follows WHERE follower_id = ? AND following_id = ?", (session['user_id'], following_id))
        followed = False
    else:
        c.execute("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", (session['user_id'], following_id))
        followed = True
        c.execute("INSERT INTO notifications (user_id, from_user_id, type) VALUES (?, ?, 'follow')",
                  (following_id, session['user_id']))
    
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'followed': followed})

# ========== ПОИСК ==========
@app.route('/api/users/search')
def search_users():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    q = request.args.get('q', '')
    if len(q) < 1:
        return jsonify({'users': []})
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''
        SELECT id, username, name, avatar, is_verified FROM users 
        WHERE username LIKE ? OR name LIKE ?
        ORDER BY 
            CASE 
                WHEN username = ? THEN 1
                WHEN username LIKE ? THEN 2
                WHEN name LIKE ? THEN 3
                ELSE 4
            END
        LIMIT 30
    ''', (f'%{q}%', f'%{q}%', q, f'{q}%', f'{q}%'))
    rows = c.fetchall()
    conn.close()
    
    users = []
    for r in rows:
        is_following_status = False
        if r[0] != session['user_id']:
            is_following_status = is_following(session['user_id'], r[0])
        users.append({
            'id': r[0], 'username': r[1], 'name': r[2], 'avatar': r[3],
            'is_verified': r[4], 'is_following': is_following_status
        })
    
    return jsonify({'users': users})

# ========== DIRECT (ЛИЧНЫЕ СООБЩЕНИЯ) ==========
@app.route('/api/direct/send', methods=['POST'])
def direct_send():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    data = request.json
    to_user_id = data.get('to_user_id')
    text = data.get('text', '').strip()
    sticker = data.get('sticker', '')
    
    if not to_user_id:
        return jsonify({'error': 'No recipient'}, 400)
    
    if not text and not sticker:
        return jsonify({'error': 'Empty message'}, 400)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Сохраняем сообщение
    c.execute("INSERT INTO direct_messages (from_user_id, to_user_id, text, sticker) VALUES (?, ?, ?, ?)",
              (session['user_id'], to_user_id, text, sticker))
    
    # Обновляем или создаём чат
    user1, user2 = sorted([session['user_id'], to_user_id])
    display_text = sticker if sticker else (text[:50] + '...' if len(text) > 50 else text)
    
    c.execute("SELECT * FROM direct_chats WHERE user1_id = ? AND user2_id = ?", (user1, user2))
    chat = c.fetchone()
    
    if chat:
        c.execute("UPDATE direct_chats SET last_message = ?, last_message_time = CURRENT_TIMESTAMP WHERE id = ?",
                  (display_text, chat[0]))
    else:
        c.execute("INSERT INTO direct_chats (user1_id, user2_id, last_message, last_message_time) VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
                  (user1, user2, display_text))
    
    conn.commit()
    conn.close()
    
    return jsonify({'success': True})

@app.route('/api/direct/chats')
def direct_chats():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    c.execute('''
        SELECT * FROM direct_chats 
        WHERE user1_id = ? OR user2_id = ?
        ORDER BY last_message_time DESC
    ''', (session['user_id'], session['user_id']))
    
    rows = c.fetchall()
    chats = []
    
    for row in rows:
        other_id = row[1] if row[1] != session['user_id'] else row[2]
        
        # Получаем данные другого пользователя
        c.execute("SELECT id, username, name, avatar, is_verified FROM users WHERE id = ?", (other_id,))
        other = c.fetchone()
        
        if other:
            # Считаем непрочитанные
            c.execute("SELECT COUNT(*) FROM direct_messages WHERE from_user_id = ? AND to_user_id = ? AND is_read = 0",
                      (other_id, session['user_id']))
            unread = c.fetchone()[0]
            
            chats.append({
                'id': row[0],
                'other_user': {
                    'id': other[0],
                    'username': other[1],
                    'name': other[2],
                    'avatar': other[3],
                    'is_verified': bool(other[4])
                },
                'last_message': row[3],
                'last_message_time': row[4],
                'unread': unread
            })
    
    conn.close()
    return jsonify({'chats': chats})

@app.route('/api/direct/messages/<int:other_user_id>')
def direct_messages(other_user_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    c.execute('''
        SELECT * FROM direct_messages 
        WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)
        ORDER BY created_at ASC
        LIMIT 200
    ''', (session['user_id'], other_user_id, other_user_id, session['user_id']))
    
    rows = c.fetchall()
    messages = []
    
    for row in rows:
        messages.append({
            'id': row[0],
            'from_user_id': row[1],
            'to_user_id': row[2],
            'text': row[3] or '',
            'sticker': row[4] or '',
            'is_read': row[5],
            'created_at': row[6]
        })
    
    # Помечаем сообщения от собеседника как прочитанные
    c.execute("UPDATE direct_messages SET is_read = 1 WHERE from_user_id = ? AND to_user_id = ?",
              (other_user_id, session['user_id']))
    conn.commit()
    conn.close()
    
    return jsonify({'messages': messages})

@app.route('/api/direct/user/<int:user_id>')
def direct_user_info(user_id):
    print(f"Direct user info requested for user_id: {user_id}")  # Отладка
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, username, name, avatar, is_verified FROM users WHERE id = ?", (user_id,))
    row = c.fetchone()
    conn.close()
    
    if not row:
        return jsonify({'error': 'User not found'}, 404)
    
    return jsonify({
        'id': row[0],
        'username': row[1],
        'name': row[2],
        'avatar': row[3],
        'is_verified': bool(row[4])
    })

# ========== ПОДПИСЧИКИ И ПОДПИСКИ ==========
@app.route('/api/user/<int:user_id>/followers')
def get_followers(user_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''
        SELECT u.id, u.username, u.name, u.avatar, u.is_verified
        FROM follows f
        JOIN users u ON f.follower_id = u.id
        WHERE f.following_id = ?
        ORDER BY f.created_at DESC
    ''', (user_id,))
    rows = c.fetchall()
    conn.close()
    
    followers = []
    for r in rows:
        followers.append({
            'id': r[0], 'username': r[1], 'name': r[2], 'avatar': r[3], 'is_verified': r[4]
        })
    
    return jsonify({'followers': followers})

@app.route('/api/user/<int:user_id>/following')
def get_following(user_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''
        SELECT u.id, u.username, u.name, u.avatar, u.is_verified
        FROM follows f
        JOIN users u ON f.following_id = u.id
        WHERE f.follower_id = ?
        ORDER BY f.created_at DESC
    ''', (user_id,))
    rows = c.fetchall()
    conn.close()
    
    following = []
    for r in rows:
        following.append({
            'id': r[0], 'username': r[1], 'name': r[2], 'avatar': r[3], 'is_verified': r[4]
        })
    
    return jsonify({'following': following})

# ========= НАКРУТКА ПОДПИСЧИКОВ =======
# НАКРУТКА ПОДПИСЧИКОВ (АДМИН)
@app.route('/api/admin/add_followers', methods=['POST'])
def admin_add_followers():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    
    admin = get_user_by_id(session['user_id'])
    if not admin or not admin.get('is_admin'):
        return jsonify({'error': 'Forbidden'}, 403)
    
    data = request.json
    target_username = data.get('username')
    count = data.get('count', 1)
    
    if not target_username:
        return jsonify({'error': 'Username required'}, 400)
    
    target = get_user_by_username(target_username)
    if not target:
        return jsonify({'error': 'User not found'}, 404)
    
    # Создаём фейковых пользователей-ботов для подписок
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    added = 0
    for i in range(count):
        bot_username = f"follower_{target['id']}_{i}_{secrets.token_hex(4)}"
        bot_password = hashlib.sha256("botpass".encode()).hexdigest()
        
        # Проверяем, не существует ли уже такой бот
        c.execute("SELECT * FROM users WHERE username = ?", (bot_username,))
        if not c.fetchone():
            c.execute("INSERT INTO users (username, password, name, avatar, is_verified) VALUES (?, ?, ?, ?, ?)",
                      (bot_username, bot_password, f"Подписчик {i+1}", "🐱", 0))
            bot_id = c.lastrowid
            
            # Подписываем бота на целевого пользователя
            c.execute("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", (bot_id, target['id']))
            added += 1
    
    conn.commit()
    conn.close()
    
    return jsonify({'success': True, 'added': added, 'message': f'Добавлено {added} подписчиков пользователю {target["username"]}'})

# ========== УВЕДОМЛЕНИЯ ==========
@app.route('/api/notifications')
def get_notifications():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute('''
        SELECT n.id, n.user_id, n.from_user_id, n.type, n.post_id, n.is_read, n.created_at,
               u.username, u.name, u.avatar
        FROM notifications n
        JOIN users u ON n.from_user_id = u.id
        WHERE n.user_id = ?
        ORDER BY n.created_at DESC
        LIMIT 50
    ''', (session['user_id'],))
    rows = c.fetchall()
    
    c.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (session['user_id'],))
    conn.commit()
    conn.close()
    
    notifications = []
    for r in rows:
        notifications.append({
            'id': r[0],
            'user_id': r[1],
            'from_user_id': r[2],
            'type': r[3],
            'post_id': r[4],
            'is_read': r[5],
            'created_at': r[6],
            'username': r[7],
            'name': r[8],
            'avatar': r[9]
        })
    
    return jsonify({'notifications': notifications})

@app.route('/api/notifications/unread_count')
def unread_notifications_count():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}, 401)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0", (session['user_id'],))
    count = c.fetchone()[0]
    conn.close()
    return jsonify({'count': count})

# ========== АДМИН-ПАНЕЛЬ ==========
@app.route('/api/admin/stats')
def admin_stats():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    user = get_user_by_id(session['user_id'])
    if not user or not user.get('is_admin'):
        return jsonify({'error': 'Forbidden'}, 403)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM users"); total_users = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM posts"); total_posts = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM users WHERE is_verified = 1"); verified_users = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM follows"); total_follows = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM direct_messages"); total_messages = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM posts WHERE date(created_at) = date('now')"); today_posts = c.fetchone()[0]
    c.execute("SELECT COUNT(*) FROM users WHERE date(created_at) = date('now')"); new_users_today = c.fetchone()[0]
    conn.close()
    
    return jsonify({
        'total_users': total_users, 'total_posts': total_posts, 'verified_users': verified_users,
        'total_follows': total_follows, 'total_messages': total_messages,
        'today_posts': today_posts, 'new_users_today': new_users_today
    })

@app.route('/api/admin/users')
def admin_get_users():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    user = get_user_by_id(session['user_id'])
    if not user or not user.get('is_admin'):
        return jsonify({'error': 'Forbidden'}, 403)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, username, name, avatar, is_verified, is_admin, created_at FROM users ORDER BY created_at DESC")
    rows = c.fetchall()
    conn.close()
    
    users = [{'id': r[0], 'username': r[1], 'name': r[2], 'avatar': r[3], 'is_verified': r[4], 'is_admin': r[5], 'created_at': r[6]} for r in rows]
    return jsonify({'users': users})

@app.route('/api/admin/verify', methods=['POST'])
def admin_verify_user():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    admin = get_user_by_id(session['user_id'])
    if not admin or not admin.get('is_admin'):
        return jsonify({'error': 'Forbidden'}, 403)
    
    data = request.json
    user_id = data.get('user_id')
    is_verified = data.get('is_verified', 0)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE users SET is_verified = ? WHERE id = ?", (is_verified, user_id))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/api/admin/make_admin', methods=['POST'])
def admin_make_admin():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}, 401)
    admin = get_user_by_id(session['user_id'])
    if not admin or not admin.get('is_admin'):
        return jsonify({'error': 'Forbidden'}, 403)
    
    data = request.json
    user_id = data.get('user_id')
    is_admin = data.get('is_admin', 0)
    
    if user_id == session['user_id']:
        return jsonify({'error': 'Нельзя изменить свой статус'}, 400)
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE users SET is_admin = ? WHERE id = ?", (is_admin, user_id))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)