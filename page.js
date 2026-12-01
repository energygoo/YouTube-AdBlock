// Работает внутри страницы YouTube: вычищает данные о рекламе
// из ответов сервера до того, как их увидит плеер.
(function () {
  'use strict';
  if (window.__ytNoAdsPage) return;
  window.__ytNoAdsPage = true;

  const AD_KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];

  function prune(obj, depth) {
    if (!obj || typeof obj !== 'object' || depth > 6) return obj;
    for (const key of AD_KEYS) {
      if (key in obj) {
        try { delete obj[key]; } catch (e) { /* ignore */ }
      }
    }
    for (const k in obj) {
      const v = obj[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) prune(v, depth + 1);
    }
    return obj;
  }

  // 1. Данные, встроенные прямо в страницу при первой загрузке.
  function trap(name) {
    let value = prune(window[name], 0);
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get() { return value; },
        set(v) { value = prune(v, 0); }
      });
    } catch (e) { /* ignore */ }
  }
  trap('ytInitialPlayerResponse');

  // 2. Данные, которые плеер подгружает при переходе между видео.
  const PLAYER_URL = /\/youtubei\/v1\/(player|next)\b/;
  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const p = origFetch.apply(this, arguments);
      if (!PLAYER_URL.test(url)) return p;
      return p.then(function (res) {
        if (!res || !res.ok) return res;
        return res.clone().text().then(function (text) {
          let data;
          try { data = JSON.parse(text); } catch (e) { return res; }
          if (!AD_KEYS.some(function (k) { return text.indexOf('"' + k + '"') !== -1; })) return res;
          prune(data, 0);
          if (data.playerResponse) prune(data.playerResponse, 0);
          const out = new Response(JSON.stringify(data), {
            status: res.status,
            statusText: res.statusText,
            headers: res.headers
          });
          try { Object.defineProperty(out, 'url', { value: res.url }); } catch (e) { /* ignore */ }
          return out;
        }).catch(function () { return res; });
      });
    };
  }
})();
