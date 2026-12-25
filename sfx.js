/* පොදු ශබ්ද: බටන ටක්, හරි/වැරදි නාද, නිශ්ශබ්ද කිරීම */
(function () {
  var muted = false;
  try { muted = localStorage.getItem('g6mute') === '1'; } catch (e) {}
  var AC = window.AudioContext || window.webkitAudioContext;
  var masters = [], lastSound = 0, lastTouch = 0, ac = null;

  /* පිටුවේම ඇති ශබ්දත් නිශ්ශබ්ද බටනයට යටත් කරයි */
  if (window.AudioNode && window.AudioDestinationNode) {
    var connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest) {
      if (dest instanceof AudioDestinationNode) {
        lastSound = Date.now();
        var ctx = this.context;
        if (!ctx._master) {
          ctx._master = ctx.createGain();
          ctx._master.gain.value = muted ? 0 : 1;
          connect.call(ctx._master, dest);
          masters.push(ctx._master);
        }
        connect.call(this, ctx._master);
        return dest;
      }
      return connect.apply(this, arguments);
    };
    ['createOscillator', 'createBufferSource'].forEach(function (n) {
      var proto = (window.BaseAudioContext || AC).prototype, f = proto[n];
      proto[n] = function () { lastSound = Date.now(); return f.apply(this, arguments); };
    });
  }

  function tone(freq, at, dur, type, vol, to) {
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function play(kind) {
    if (muted || !AC) return;
    try {
      ac = ac || new AC();
      if (ac.state === 'suspended') ac.resume();
      if (kind === 'tap') tone(620, 0, 0.09, 'triangle', 0.16, 880);
      else if (kind === 'turn') { tone(420, 0, 0.12, 'sine', 0.14, 760); tone(880, 0.07, 0.12, 'sine', 0.08); }
      else if (kind === 'good') [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.085, 0.2, 'triangle', 0.16); });
      else if (kind === 'bad') { tone(260, 0, 0.16, 'square', 0.07, 200); tone(190, 0.15, 0.22, 'square', 0.07, 150); }
    } catch (e) {}
  }

  window.SFX = {
    play: play,
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = m;
      try { localStorage.setItem('g6mute', m ? '1' : '0'); } catch (e) {}
      masters.forEach(function (g) { g.gain.value = m ? 0 : 1; });
    }
  };
  if (window.SFX_SHELL) return;

  window.addEventListener('message', function (e) {
    if (e.data && e.data.g6mute !== undefined) window.SFX.setMuted(e.data.g6mute);
  });

  /* ෆෝන් අකුරු නිසා පිටුවට නොගැළපේ නම් ටිකක් කුඩා කර ගළපයි */
  var k = 1;
  function fitSheet() {
    var s = document.querySelector('.sheet');
    if (!s) return;
    var bottom = 0, top = s.getBoundingClientRect().top;
    for (var i = 0; i < s.children.length; i++) {
      var c = s.children[i], cs = getComputedStyle(c);
      if (cs.position === 'absolute' || cs.position === 'fixed' || cs.display === 'none') continue;
      bottom = Math.max(bottom, (c.getBoundingClientRect().bottom - top) / k, (c.offsetTop + c.scrollHeight));
    }
    var need = bottom + 8;
    if (need <= 540 / k + 1) return;
    k = Math.max(0.82, 540 / need);
    s.style.width = 420 / k + 'px';
    s.style.height = 540 / k + 'px';
    s.style.transformOrigin = '0 0';
    s.style.transform = 'scale(' + k + ')';
  }
  window.addEventListener('load', function () {
    var run = function () { setTimeout(fitSheet, 60); setTimeout(fitSheet, 500); };
    if (document.fonts) document.fonts.ready.then(run); else run();
  });
  document.addEventListener('click', function () { setTimeout(fitSheet, 350); });

  function clickable(el) {
    for (; el && el.nodeType === 1 && el !== document.body; el = el.parentNode) {
      if (/^(BUTTON|INPUT|A|SELECT)$/i.test(el.tagName) || getComputedStyle(el).cursor === 'pointer') return true;
    }
    return false;
  }
  document.addEventListener('pointerdown', function () { lastTouch = Date.now(); }, true);
  document.addEventListener('click', function (e) {
    var t0 = Date.now() - 5;
    lastTouch = Date.now();
    if (!clickable(e.target)) return;
    /* පිටුවේම ශබ්දයක් නැති විට පමණක් */
    setTimeout(function () { if (lastSound < t0 - 120) play('tap'); }, 40);
  }, true);

  var GOOD = /^(ok|perfect|goodflash|yes|hit)$/, BAD = /^(bad|badflash|nope|miss|shake|no|warn)$/;
  new MutationObserver(function (list) {
    if (Date.now() - lastTouch > 2500) return;   /* ළමයා ඔබන තෙක් ශබ්ද නැත */
    var kind = null;
    list.forEach(function (m) {
      var old = ' ' + (m.oldValue || '') + ' ';
      String(m.target.getAttribute('class') || '').split(/\s+/).forEach(function (c) {
        if (old.indexOf(' ' + c + ' ') >= 0) return;
        if (BAD.test(c)) kind = 'bad'; else if (GOOD.test(c) && !kind) kind = 'good';
      });
    });
    if (kind) setTimeout(function () {
      if (Date.now() - lastSound > 450) play(kind);
    }, 90);
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
})();
