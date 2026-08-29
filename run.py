import webview
import threading
from app import app

def start_flask():
    app.run(host='127.0.0.1', port=5000, debug=False)

if __name__ == '__main__':
    # Запускаем Flask в отдельном потоке
    threading.Thread(target=start_flask, daemon=True).start()
    
    # Создаём окно приложения
    webview.create_window(
        title='Localy — мессенджер',
        url='http://127.0.0.1:5000',
        width=1200,
        height=800,
        resizable=True,
        fullscreen=False
    )
    webview.start()