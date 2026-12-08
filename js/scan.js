/* Gymzaro — reads QR codes with the phone's camera, or from a photo.
   It uses the phone's own QR reader when it has one (most Android phones), else jsQR, a reader that is loaded
   the first time it's needed and then kept on the phone, so it also works without internet. */
(function () {
  'use strict';
  const CB = window.CB, U = CB.ui, { $, esc, icon } = U;

  /* ---------- the reader ---------- */
  let reader = null;
  function loadReader() {
    if (window.jsQR) return Promise.resolve(window.jsQR);
    if (!reader) {
      reader = new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'js/vendor/jsQR.js';
        s.onload = () => (window.jsQR ? ok(window.jsQR) : no(new Error('no reader')));
        s.onerror = () => { reader = null; s.remove(); no(new Error('no reader')); };
        document.head.appendChild(s);
      });
    }
    return reader;
  }
  // The phone's own QR reader, or null.
  let det = undefined;
  async function builtIn() {
    if (det !== undefined) return det;
    det = null;
    try {
      if ('BarcodeDetector' in window) {
        const formats = await window.BarcodeDetector.getSupportedFormats();
        if (formats.includes('qr_code')) det = new window.BarcodeDetector({ formats: ['qr_code'] });
      }
    } catch (e) { det = null; }
    return det;
  }
  // Reads a QR code from a canvas. Resolves to its text, or ''.
  async function readCanvas(canvas) {
    const d = await builtIn();
    if (d) {
      try { const r = await d.detect(canvas); if (r && r[0]) return r[0].rawValue || ''; } catch (e) { /* try jsQR below */ }
    }
    const read = await loadReader();
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const r = read(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'attemptBoth' });
    return r ? r.data : '';
  }

  // Gets the reader ready in the background while there's internet, so a scan still works if it drops later.
  function warm() {
    builtIn().then((d) => { if (!d) loadReader().catch(() => {}); });
  }

  const hasCamera = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  // Why the camera didn't start, in words for the screen.
  function why(err) {
    const n = err && err.name;
    if (err && err.message === 'no reader') return 'The QR reader couldn’t load. Connect to the internet once, then try again.';
    if (!hasCamera()) return window.isSecureContext === false ? 'The camera only works when Gymzaro is opened from its web address (https://…). Use a photo instead.' : 'This browser can’t use the camera. Use a photo instead, or try Chrome or Safari.';
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Camera access is blocked. Allow the camera for this site in your browser’s settings, or use a photo instead.';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No camera was found. Use a photo instead.';
    if (n === 'NotReadableError' || n === 'AbortError') return 'The camera is in use by another app. Close it and try again.';
    return 'The camera couldn’t start. Try again, or use a photo instead.';
  }
  const fail = (e) => { const x = e instanceof Error ? e : new Error(String(e)); x.text = why(x); return x; };

  /* Starts the camera in a <video> and calls onCode(text) for each QR code it reads. A code that stays in front of
     the camera is read once; it's read again after it has been out of view for 2.5 seconds.
     Resolves to { stop(), flip() }, or rejects with an Error whose .text says what went wrong. */
  async function start(video, onCode, o) {
    o = o || {};
    let facing = o.facing === 'user' ? 'user' : 'environment', stream = null, timer = 0, stopped = false, busy = false;
    let lastText = '', lastSeen = 0;
    if (!hasCamera()) throw fail(new Error('no camera'));
    const d = await builtIn();
    let read = null;
    if (!d) { try { read = await loadReader(); } catch (e) { throw fail(e); } }
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });

    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      } catch (e) { throw fail(e); }
      if (stopped) { shut(); return; }
      video.setAttribute('playsinline', '');
      video.muted = true;
      video.srcObject = stream;
      video.classList.toggle('mirror', facing === 'user');
      try { await video.play(); } catch (e) { /* it plays as soon as it can */ }
    }
    function shut() {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      try { video.srcObject = null; } catch (e) { /* ignore */ }
    }
    async function frame() {
      if (!video.videoWidth) return '';
      if (d) { const r = await d.detect(video); return r && r[0] ? r[0].rawValue : ''; }
      // Read a smaller copy: quicker, and plenty for a QR in front of the camera.
      const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.round(video.videoWidth * k), h = Math.round(video.videoHeight * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.drawImage(video, 0, 0, w, h);
      const r = read(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
      return r ? r.data : '';
    }
    async function tick() {
      if (stopped) return;
      if (!video.isConnected) { stop(); return; } // its screen was closed
      if (!busy && video.readyState >= 2) {
        busy = true;
        try {
          const text = await frame(), now = Date.now();
          if (text && !stopped) {
            const again = text === lastText && now - lastSeen < 2500;
            lastText = text; lastSeen = now;
            if (!again) onCode(text);
          }
        } catch (e) { /* this frame couldn't be read: try the next */ }
        busy = false;
      }
      timer = setTimeout(tick, d ? 120 : 150);
    }
    // Phones pause the camera when the screen turns off or another app opens: start it again on return.
    function onShow() {
      if (document.hidden || stopped) return;
      const live = stream && stream.getVideoTracks().some((t) => t.readyState === 'live');
      if (!live) { shut(); open().catch(() => {}); } else if (video.paused) video.play().catch(() => {});
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onShow);
      shut();
    }
    await open();
    document.addEventListener('visibilitychange', onShow);
    tick();
    return {
      stop,
      async flip() {
        facing = facing === 'user' ? 'environment' : 'user';
        shut();
        await open();
        return facing;
      },
    };
  }

  // How many cameras this device has (known once the camera has been allowed).
  async function cameras() {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === 'videoinput').length; } catch (e) { return 0; }
  }

  /* Reads a QR code from a photo. Resolves to its text, or '' if none was found. Big photos are read at a few
     sizes, because a QR that fills only part of the photo can be missed at one size and found at another. */
  function readPhoto(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = async () => {
        try {
          const big = Math.max(img.naturalWidth, img.naturalHeight) || 1;
          for (const side of [1000, 1600, 700, 2400]) {
            const k = Math.min(1, side / big), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, w, h);
            const text = await readCanvas(c);
            if (text) { ok(text); return; }
            if (k === 1) break;
          }
          ok('');
        } catch (e) { no(fail(e)); } finally { URL.revokeObjectURL(url); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(Object.assign(new Error('bad photo'), { text: 'That photo couldn’t be opened. Try another one.' })); };
      img.src = url;
    });
  }

  /* The scanner screen. o: { title, tip, onText(text) }.
     onText decides what a code means: it returns words to show (and the camera keeps looking), or nothing
     when it's done (the scanner then closes). */
  function open(o) {
    let cam = null, done = false;
    U.modal(o.title || 'Scan a QR code',
      '<div class="scan"><div class="scan-view"><video muted playsinline aria-hidden="true"></video><i class="scan-aim" aria-hidden="true"></i>' +
        '<p class="scan-msg" id="scMsg">' + icon('camera') + '<span>Starting the camera…</span></p></div>' +
        '<p class="scan-tip">' + esc(o.tip || 'Hold the QR code inside the frame.') + '</p>' +
        '<p class="scan-say" id="scSay" role="status" aria-live="polite"></p>' +
        '<div class="modal-actions"><button class="btn ghost" type="button" id="scFlip" hidden>' + icon('refresh') + ' Switch camera</button>' +
        '<label class="btn" id="scPhotoBtn">' + icon('upload') + ' Use a photo<input type="file" accept="image/*" id="scPhoto" hidden></label></div></div>',
      (card, close) => {
        const video = $('video', card), msg = $('#scMsg', card), say = $('#scSay', card), flip = $('#scFlip', card), photo = $('#scPhoto', card);
        const show = (text, bad) => { say.textContent = text || ''; say.classList.toggle('bad', !!bad); };
        const handle = (text) => {
          if (done) return;
          const r = o.onText(String(text || '').trim());
          if (r) { show(r, true); return; }
          done = true;
          close();
        };
        start(video, handle).then(async (c) => {
          if (done || !video.isConnected) { c.stop(); return; }
          cam = c;
          msg.hidden = true;
          card.classList.add('live');
          if ((await cameras()) > 1) flip.hidden = false;
        }, (e) => {
          msg.innerHTML = icon('alert') + '<span>' + esc(e.text || why(e)) + '</span>';
          msg.classList.add('bad');
          $('#scPhotoBtn', card).classList.add('primary');
        });
        flip.addEventListener('click', () => { if (cam) cam.flip().catch((e) => show(e.text || why(e), true)); });
        photo.addEventListener('change', () => {
          const f = photo.files && photo.files[0];
          photo.value = '';
          if (!f) return;
          show('Reading the photo…');
          readPhoto(f).then((text) => {
            if (!text) { show('No QR code found in that photo. Take it closer, with the whole QR in the picture.', true); return; }
            handle(text);
          }, (e) => show(e.text || why(e), true));
        });
      }, { focus: false, cls: 'sheet scan-card', onClose: () => { done = true; if (cam) cam.stop(); cam = null; } });
  }

  CB.scan = { open, start, readPhoto, hasCamera, warm };
})();
