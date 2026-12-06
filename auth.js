(function () {
    const GAS_ID = 'AKfycbwepXplHyn5_7-smCvzFtZ9qBbXim2UeP3YU7f8Hif-84v3wZn1BaVFpu0QBhumm8Wm';
    const API_URL = '//' + 'script.google.com/macros/s/' + GAS_ID + '/exec';

    let deviceId = localStorage.getItem('sadDeviceId');
    if (!deviceId) {
        deviceId = 'dev-' + Math.random().toString(36).slice(2, 10);
        localStorage.setItem('sadDeviceId', deviceId);
    }

    async function verifyKey(key, isSilent = false) {
        const errEl = document.getElementById('sadAuthErr');
        const btn = document.getElementById('sadAuthBtn');
        if (btn && !isSilent) { btn.disabled = true; btn.textContent = 'Проверяем...'; }
        if (errEl) errEl.textContent = '';

        try {
            const url = `https:${API_URL}?key=${encodeURIComponent(key)}&device=${encodeURIComponent(deviceId)}`;
            const res = await fetch(url);
            const data = await res.json();

            if (data.ok) {
                localStorage.setItem('sadLicenseKey', key);
                const overlay = document.getElementById('sadAuthOverlay');
                if (overlay) overlay.remove();
            } else {
                localStorage.removeItem('sadLicenseKey');
                showOverlay(data.msg || 'Неверный ключ активации');
            }
        } catch (e) {
            if (!isSilent && errEl) errEl.textContent = 'Нет связи с сервером проверки. Проверьте интернет.';
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Активировать доступ'; }
        }
    }

    function showOverlay(errorMsg = '') {
        let overlay = document.getElementById('sadAuthOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'sadAuthOverlay';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(20,45,30,0.94);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif;';
            overlay.innerHTML = `
                <div style="background:#fff;border-radius:18px;max-width:380px;width:100%;padding:24px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,0.25);">
                    <div style="font-size:36px;margin-bottom:8px;">🌱</div>
                    <h2 style="margin:0 0 8px;color:#1b4332;font-size:20px;">Умный Календарь Садовода</h2>
                    <p style="margin:0 0 16px;color:#4a5568;font-size:14px;line-height:1.4;">Введите персональный ключ активации из вашей покупки на Wildberries:</p>
                    <input id="sadAuthInput" type="text" placeholder="Например: SAD-1234-56" style="width:100%;box-sizing:border-box;padding:12px;border:2px solid #cbd5e0;border-radius:10px;font-size:16px;text-align:center;text-transform:uppercase;margin-bottom:10px;outline:none;">
                    <div id="sadAuthErr" style="color:#e53e3e;font-size:13px;min-height:18px;margin-bottom:10px;"></div>
                    <button id="sadAuthBtn" style="width:100%;padding:13px;background:#2d6a4f;color:#fff;border:none;border-radius:10px;font-size:16px;font-weight:bold;cursor:pointer;">Активировать доступ</button>
                    <p style="margin:12px 0 0;color:#718096;font-size:12px;">1 ключ действует до 2 устройств (телефон + ПК)</p>
                </div>`;
            document.body.appendChild(overlay);
            document.getElementById('sadAuthBtn').onclick = () => {
                const val = document.getElementById('sadAuthInput').value.trim().toUpperCase();
                if (!val) { document.getElementById('sadAuthErr').textContent = 'Введите ключ'; return; }
                verifyKey(val, false);
            };
        }
        if (errorMsg) document.getElementById('sadAuthErr').textContent = errorMsg;
    }

    window.addEventListener('DOMContentLoaded', () => {
        const savedKey = localStorage.getItem('sadLicenseKey');
        if (savedKey) {
            verifyKey(savedKey, true);
        } else {
            showOverlay();
        }
    });
})();
