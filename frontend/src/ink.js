// Load in both page heads, before the first paint.
(() => {
  if (typeof document === 'undefined') return;
  const colour = '#191718';
  const key = 'iris:ink:arrival';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (location.pathname.endsWith('/prism')) {
    let stamp = 0;
    try {
      stamp = Number(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch {}
    if (stamp && Date.now() - stamp < 10000 && !reduced.matches) {
      const css = document.createElement('style');
      css.textContent = `
        html { background: ${colour} }
        @media (prefers-reduced-motion: no-preference) {
          @keyframes iris-reveal {
            from { opacity:0; transform:translateY(14px) }
            to { opacity:1; transform:none }
          }
          #root > header, #root > main, #root > footer {
            animation: iris-reveal .54s cubic-bezier(.2,.7,.2,1) backwards;
          }
          #root > main { animation-delay:.055s }
        }`;
      document.head.append(css);
      addEventListener('pagehide', () => css.remove(), {once:true});
    }
    return;
  }

  let layer, frame, fallback, leaving = false;
  function clean() {
    clearTimeout(fallback);
    cancelAnimationFrame(frame);
    layer?.remove();
    layer = null;
    leaving = false;
    document.querySelector('nav details[open]')?.removeAttribute('open');
  }
  addEventListener('pagehide', clean);
  addEventListener('pageshow', e => { if (e.persisted) clean(); });

  document.addEventListener('click', e => {
    const link = e.target.closest('a[href="/prism"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey ||
        e.altKey || e.shiftKey || link.target || reduced.matches) return;
    if (leaving) { e.preventDefault(); return; }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const box = link.getBoundingClientRect();
    const x = e.detail ? e.clientX : box.left + box.width/2;
    const y = e.detail ? e.clientY : box.top + box.height/2;
    const w = innerWidth, h = innerHeight;
    const reach = Math.hypot(Math.max(x,w-x), Math.max(y,h-y));
    const scale = Math.min(1.5,devicePixelRatio || 1);
    canvas.width = Math.ceil(w*scale);
    canvas.height = Math.ceil(h*scale);
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;touch-action:none';
    canvas.setAttribute('aria-hidden','true');
    ctx.scale(scale,scale);
    ctx.translate(x,y);
    ctx.fillStyle = colour;
    const tau = 2*Math.PI;
    const drops = Array.from({length:46}, () => {
      const angle = Math.random()*tau;
      const distance = 45 + Math.random()*Math.min(490,reach*.55);
      return {dx:Math.cos(angle)*distance, dy:Math.sin(angle)*distance,
              distance, size:1.5+Math.random()**3*19};
    });
    // A varying radius gives each layer a wet, uneven leading edge.
    function bloom(radius, t, opacity) {
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      for (let i=0; i<=512; i++) {
        const a = i*tau/512;
        const r = radius*(1+.087*Math.sin(5*a+t*3)+.056*Math.cos(9*a-t*4)
          +.026*Math.sin(19*a+t*6)+.012*Math.cos(37*a)+.006*Math.sin(81*a));
        ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      ctx.closePath();
      ctx.fill();
    }
    e.preventDefault();
    leaving = true;
    layer = canvas;
    document.body.append(canvas);
    function enter() {
      clearTimeout(fallback);
      cancelAnimationFrame(frame);
      try { sessionStorage.setItem(key,String(Date.now())); } catch {}
      location.assign(link.href);
    }
    fallback = setTimeout(enter, 1500);
    const start = performance.now();
    function paint(now) {
      const t = Math.min(1, Math.max(0,(now-start)/880));
      ctx.clearRect(-x,-y,w+1,h+1);
      const radius = 7 + reach*1.32*(.09*t+.91*t*t*(2-t));
      for (const drop of drops) {
        const k = Math.min(1,Math.max(0,(radius/drop.distance-.25)*3));
        if (!k) continue;
        ctx.beginPath();
        ctx.arc(drop.dx,drop.dy,k*drop.size,0,tau);
        ctx.fill();
      }
      bloom(radius*1.09,t+.13,.15);
      bloom(radius*1.04,t+.04,.42);
      bloom(radius,t,1);
      if (t<1 && !reduced.matches) frame=requestAnimationFrame(paint);
      else {
        canvas.style.background = colour;
        frame=requestAnimationFrame(enter);
      }
    }
    paint(start);
  });
})();
