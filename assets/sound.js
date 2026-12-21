/* Click sound for every page: made in the browser, no audio file.
   A soft low thump, a quick rising chime and a short airy tail.
   Silent on the Privacy and Terms links (by request). */
(() => {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const LEN = 0.46;                       // the whole sound, echo tail included: a page never changes before it ends
  let ac, out, master, startedAt = -1, leaving = false;

  function note(type, from, to, at, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + dur * .6);
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    o.connect(g).connect(out); o.start(at); o.stop(at + dur + .02);
  }
  function wake() {
    if (!ac) {
      ac = new AC(); master = ac.createGain(); master.connect(ac.destination);
      out = ac.createGain(); out.gain.value = .55; out.connect(master);
      const echo = ac.createDelay(), fb = ac.createGain(), wet = ac.createGain();
      echo.delayTime.value = .085; fb.gain.value = .24; wet.gain.value = .24;
      out.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(master);
    }
    if (ac.state !== 'running') ac.resume();
  }
  function play() {
    wake();
    const t = ac.currentTime + .005;
        note('sine', 190, 70, t, .16, .32);             // thump
    note('triangle', 520, 784, t + .012, .2, .12);  // rise
    note('sine', 1046, 1568, t + .055, .28, .075);  // sparkle
    startedAt = performance.now();
  }
  // while the sound plays out, the page dims to black, so the click feels instant and nothing is cut
  let veil;
  function dim(ms) {
    if (!veil) { veil = document.createElement('div'); veil.setAttribute('aria-hidden', 'true');
      veil.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:2147483647;transition:opacity ' + Math.max(120, ms - 60) + 'ms ease'; }
    document.body.appendChild(veil); veil.getBoundingClientRect(); veil.style.opacity = '1';
  }
  const silent = a => /(^|\/)(privacy|terms)(\.html)?([?#]|$)/.test(a.getAttribute('href') || '');
  // a link that loads another page in this tab (the sound would be cut off if nothing waited)
  function leavesPage(a, e) {
    if (a.target && a.target !== '_self') return false;
    if (a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return false;
    let u; try { u = new URL(a.href, location.href); } catch (x) { return false; }
    if (!/^https?:$/.test(u.protocol)) return false;                       // mailto: and the like keep the page open
    const same = u.origin === location.origin && u.pathname.replace(/\/index(\.html)?$/, '/') === location.pathname.replace(/\/index(\.html)?$/, '/') && u.search === location.search;
    return !(same && u.hash);                                              // jumps within this page don't leave it
  }
  // true when the previous page in this tab is the one the link points to (then Back restores it exactly as it was)
  function cameFrom(href) {
    try {
      const r = new URL(document.referrer), u = new URL(href, location.href), norm = p => p.replace(/\/index(\.html)?$/, '/');
      return history.length > 1 && r.origin === location.origin && norm(r.pathname) === norm(u.pathname);
    } catch (x) { return false; }
  }
  const target = e => e.target.closest && e.target.closest('a[href], button');

  // with a mouse the sound starts on press, so a page-changing link barely waits at all
  document.addEventListener('pointerdown', e => {
    wake();
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = target(e); if (!el || el.disabled || (el.tagName === 'A' && silent(el))) return;
    play(); el.__pressed = startedAt;
  }, true);

  document.addEventListener('click', e => {
    if (!e.isTrusted || leaving) return;
    const el = target(e); if (!el || el.disabled) return;
    if (el.tagName === 'A' && silent(el)) return;
    const pressed = el.__pressed && performance.now() - el.__pressed < 1000; el.__pressed = 0;
    if (!pressed) play();
    if (el.tagName === 'A' && leavesPage(el, e)) {
      e.preventDefault();
      const wait = Math.max(0, LEN * 1000 - (performance.now() - startedAt));
      dim(wait); leaving = true;
      const href = el.href, back = el.hasAttribute('data-back') && cameFrom(href);
      setTimeout(() => { if (back) history.back(); else location.href = href; }, wait);
    }
  }, true);

  // the dropdown plays when an option is picked, not when its menu closes
  document.addEventListener('change', e => { if (e.isTrusted && e.target.tagName === 'SELECT') play(); }, true);
  document.addEventListener('keydown', wake, true);
  // coming back with the Back button: sound ready again at full volume
  addEventListener('pageshow', () => { leaving = false; if (veil) veil.remove(); if (master) { master.gain.cancelScheduledValues(0); master.gain.value = 1; } });
})();
