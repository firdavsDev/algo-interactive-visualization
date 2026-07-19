(function(){
  'use strict';

  var LANG_KEY = 'afg-lang';
  var MUTED_KEY = 'afg-muted';

  function readStorage(key){
    try { return window.localStorage.getItem(key); }
    catch (e) { return null; }
  }
  function writeStorage(key, value){
    try { window.localStorage.setItem(key, value); }
    catch (e) { /* localStorage unavailable (private mode, disabled, etc) — state just won't persist */ }
  }

  /* ---------- sound: short synthesized click, no audio files ---------- */
  var muted = false;
  var audioCtx = null;
  function playClick(){
    if (muted) return;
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

    /* ---------- sound ---------- */
    muted = readStorage(MUTED_KEY) === '1';
    var soundBtn = document.getElementById('sound-toggle');
    if (soundBtn) {
      var refreshSoundBtn = function(){
        soundBtn.textContent = muted ? '🔇 Sound: Off' : '🔊 Sound: On';
        soundBtn.setAttribute('aria-pressed', String(muted));
      };
      soundBtn.addEventListener('click', function(){
        muted = !muted;
        refreshSoundBtn();
        writeStorage(MUTED_KEY, muted ? '1' : '0');
        playClick();
      });
      refreshSoundBtn();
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
