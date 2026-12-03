let html5QrScanner = null;

export async function startKasirScanner(onScanSuccessCallback) {
  const modal = document.getElementById('scanner-modal');
  if (!modal) return;
  modal.classList.remove('hidden');

  if (!window.Html5Qrcode) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  if (html5QrScanner) {
    try {
      await html5QrScanner.stop();
    } catch (_) {}
  }

  html5QrScanner = new window.Html5Qrcode('qr-reader-box');

  try {
    await html5QrScanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 180 } },
      async (decodedText) => {
        await stopKasirScanner();
        onScanSuccessCallback(decodedText.trim());
      },
      () => {}
    );
  } catch (err) {
    alert('Kamera tidak dapat diakses. Pastikan izin kamera di browser sudah diizinkan: ' + err);
    await stopKasirScanner();
  }
}

export async function stopKasirScanner() {
  const modal = document.getElementById('scanner-modal');
  if (modal) modal.classList.add('hidden');

  if (html5QrScanner) {
    try {
      await html5QrScanner.stop();
      html5QrScanner.clear();
    } catch (_) {}
    html5QrScanner = null;
  }
}
