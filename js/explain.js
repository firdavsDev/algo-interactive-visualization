(function(){
  'use strict';

  var LANG_KEY = 'afg-lang';
  var THEME_KEY = 'afg-theme';
  var PROGRESS_KEY = 'afg-progress';

  function readStorage(key){
    try { return window.localStorage.getItem(key); }
    catch (e) { return null; }
  }
  function writeStorage(key, value){
    try { window.localStorage.setItem(key, value); }
    catch (e) { /* localStorage unavailable (private mode, disabled, etc) — state just won't persist */ }
  }

  /* ---------- sound: short synthesized click, no audio files, always on ---------- */
  var audioCtx = null;
  function playClick(){
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 520;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      var t0 = audioCtx.currentTime;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.05, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    } catch (e) { /* audio unsupported or blocked — page still works fine without it */ }
  }

  document.addEventListener('DOMContentLoaded', function(){
    /* ---------- language ---------- */
    var lang = readStorage(LANG_KEY) === 'uz' ? 'uz' : 'en';
    function applyLang(){
      document.body.classList.remove('lang-en', 'lang-uz');
      document.body.classList.add(lang === 'uz' ? 'lang-uz' : 'lang-en');
    }
    applyLang();

    var langBtn = document.getElementById('lang-toggle');
    if (langBtn) {
      var refreshLangBtn = function(){ langBtn.textContent = lang === 'uz' ? 'EN 🌐' : 'UZ 🌐'; };
      langBtn.addEventListener('click', function(){
        lang = lang === 'uz' ? 'en' : 'uz';
        applyLang();
        refreshLangBtn();
        writeStorage(LANG_KEY, lang);
        playClick();
      });
      refreshLangBtn();
    }

    /* ---------- theme (afg-theme; the inline head script applied the stored value pre-paint) ---------- */
    var themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      var refreshThemeBtn = function(){
        themeBtn.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '☀' : '☾';
      };
      themeBtn.addEventListener('click', function(){
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        if (dark) document.documentElement.removeAttribute('data-theme');
        else document.documentElement.setAttribute('data-theme', 'dark');
        writeStorage(THEME_KEY, dark ? 'light' : 'dark');
        refreshThemeBtn();
        playClick();
      });
      refreshThemeBtn();
    }

    /* ---------- progress: mark this algo studied (index page reads afg-progress).
       Path guard matters: this script also loads on non-algo pages (e.g. cheatsheet.html). ---------- */
    var slugMatch = location.pathname.match(/\/algos\/([\w-]+)\.html$/);
    if (slugMatch) {
      var progress;
      try { progress = JSON.parse(readStorage(PROGRESS_KEY)) || {}; }
      catch (e) { progress = {}; }
      if (typeof progress !== 'object' || progress === null || Array.isArray(progress)) progress = {};
      if (!progress[slugMatch[1]]) {
        progress[slugMatch[1]] = true;
        writeStorage(PROGRESS_KEY, JSON.stringify(progress));
      }
    }

    /* ---------- quiz reveal ---------- */
    var quizButtons = document.querySelectorAll('.quiz-q');
    quizButtons.forEach(function(btn){
      var item = btn.closest('.quiz-item');
      var answer = item ? item.querySelector('.quiz-a') : btn.nextElementSibling;
      if (!answer) return;
      btn.addEventListener('click', function(){
        answer.hidden = !answer.hidden;
        playClick();
      });
    });
  });
})();
