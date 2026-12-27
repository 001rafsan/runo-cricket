// The menu's window for a 3D game: a picture and a short film of the real game play, full screen behind the menu. When
// the chosen world is built it comes alive over the film; when the player goes in, the menu simply melts away.
export function createShow(D) {
  const el = document.createElement('div'); el.id = 'show'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="pic">' + '<div class="lay"><img alt=""><video muted loop playsinline disablepictureinpicture></video></div>'.repeat(2) + '</div><i class="bar"></i>';
  document.getElementById('intro').before(el);
  const pic = el.firstChild, bar = el.children[1], lays = [...pic.children].map(l => ({ l, img: l.children[0], film: l.children[1] }));
  const still = navigator.connection?.saveData || matchMedia('(prefers-reduced-motion:reduce)').matches;
  let on = true, awake = false, now = null, cur = 0, last = '', timer = 0, first; const ready = new Promise(r => { first = r; setTimeout(r, 5000); });
  // the film shows only once it has a picture to show; until then the still is there
  for (const L of lays) { L.film.muted = true; L.film.addEventListener('playing', () => { const m = now, go = () => { if (m === now && L === lays[cur]) L.l.classList.add('live'); }; L.film.requestVideoFrameCallback ? L.film.requestVideoFrameCallback(go) : go(); }); }
  const play = () => { const L = lays[cur]; if (!still && on && !awake && L.film.src) L.film.play().catch(() => {}); };
  // the game's own files come first over the wire; the film and the other worlds' pictures follow when the world is ready
  let free = false, late = 0; const stills = [], cars = D.cars.map(() => null), roll = () => { const L = lays[cur], S = D.list[now]; if (still || !free || !on || !S?.film || /wait|gone/.test(el.className)) return; if (L.of !== now) { L.of = now; L.film.src = S.film; } play(); if (!stills.length) for (const q of Object.values(D.list)) if (q !== S) { const p = new Image(); stills.push(p); p.src = q.img; } };
  return {
    ready, cars, get on() { return on; }, info: m => D.list[m], pics: D.cars,
    // the new world melts in over the old one
    set(m) {
      if (m === now) return; now = m; awake = false; free = false; clearTimeout(late); late = setTimeout(() => { if (!el.classList.contains('wait')) this.free(m); }, 14000); this.hook?.(false); const S = D.list[m], old = lays[cur]; cur ^= 1; const L = lays[cur]; L.l.classList.remove('live', 'up'); L.film.pause(); L.of = null; L.l.style.zIndex = 2; old.l.style.zIndex = 1;
      const show = () => { if (m !== now) return; first(); void L.l.offsetWidth; L.l.classList.add('up'); setTimeout(() => { if (m !== now) return; old.film.pause(); old.l.classList.remove('up', 'live'); }, 900); roll(); };
      L.img.onload = show; L.img.onerror = show; L.img.src = S.img; if (L.img.complete && L.img.naturalWidth) { L.img.onload = null; show(); }
    },
    // the real world is running over the film now, so the film can rest
    awake(v) { if (awake === v) return; awake = v; if (v) setTimeout(() => { if (awake) lays[cur].film.pause(); }, 900); else play(); },
    load: () => ready,
    free(m) { if (String(m) === String(now) && !free) { free = true; roll(); } },
    move(x, y, k) { const v = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(4)})`; if (v !== last) pic.style.transform = last = v; },
    open() { clearTimeout(timer); on = true; el.hidden = false; el.classList.remove('gone', 'wait'); awake = false; roll(); this.hook?.(true); },
    close() { clearTimeout(timer); on = false; el.hidden = true; for (const L of lays) L.film.pause(); this.hook?.(false); },
    // the game is being built: a thin line shows how far it is
    wait(v) { el.classList.add('wait'); bar.style.setProperty('--v', v); },
    leave() { el.classList.remove('wait'); el.classList.add('gone'); timer = setTimeout(() => this.close(), 750); },
  };
}
