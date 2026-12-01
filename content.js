// Если видеореклама всё-таки началась — сразу её пропускаем:
// жмём «Пропустить», а если кнопки нет — проматываем рекламу до конца.
(function () {
  'use strict';

  const SKIP_BUTTONS = [
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button-container button',
    '.videoAdUiSkipButton',
    'button[id^="skip-button"]'
  ].join(',');

  const CLOSE_OVERLAY = '.ytp-ad-overlay-close-button';

  let inAd = false;
  let saved = null; // громкость и скорость до рекламы

  function getPlayer() {
    return document.querySelector('#movie_player, .html5-video-player');
  }

  function isAdShowing(player) {
    return !!player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'));
  }

  function check() {
    const player = getPlayer();

    const close = document.querySelector(CLOSE_OVERLAY);
    if (close) close.click();

    if (isAdShowing(player)) {
      const video = player.querySelector('video');
      if (video) {
        if (!inAd) {
          saved = { muted: video.muted, rate: video.playbackRate };
          inAd = true;
        }
        video.muted = true;
        try { video.playbackRate = 16; } catch (e) { /* ignore */ }
        if (isFinite(video.duration) && video.duration > 0 && video.currentTime < video.duration - 0.1) {
          try { video.currentTime = video.duration; } catch (e) { /* ignore */ }
        }
      }
      document.querySelectorAll(SKIP_BUTTONS).forEach(function (btn) {
        try { btn.click(); } catch (e) { /* ignore */ }
      });
    } else if (inAd) {
      inAd = false;
      const video = player && player.querySelector('video');
      if (video && saved) {
        video.muted = saved.muted;
        video.playbackRate = saved.rate > 0 && saved.rate <= 4 ? saved.rate : 1;
      }
      saved = null;
    }
  }

  let pending = false;
  function scheduleCheck() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; check(); }, 50);
  }

  const observer = new MutationObserver(scheduleCheck);
  function start() {
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class']
    });
    check();
  }

  if (document.documentElement) start();
  else document.addEventListener('DOMContentLoaded', start);

  setInterval(check, 500);
})();
