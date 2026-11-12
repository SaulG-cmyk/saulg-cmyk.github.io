/* =========================================================
   1) Smooth scroll (Lenis) + GSAP ScrollTrigger
   2) Canvas de puntos reactivo (hero)
   3) Split text + reveals
   4) Preview de proyectos que sigue al cursor
   5) Scramble text, cursor custom y botón magnético
   ========================================================= */

(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasST = hasGSAP && typeof window.ScrollTrigger !== 'undefined';

  if (hasST) gsap.registerPlugin(ScrollTrigger);

  /* ─────────────────────────────────────────
     1. Lenis
     ───────────────────────────────────────── */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });

    if (hasST) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }

    // anclas suaves
    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (!id || id === '#') return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { duration: 1.4, offset: -64 });
      });
    });
  }

  /* ─────────────────────────────────────────
     2. Canvas de puntos
     ───────────────────────────────────────── */
  (function dotField() {
    const canvas = document.getElementById('dots');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let W = 0, H = 0, DPR = 1, gap = 32;
    let dots = [];
    let t = 0;
    let scrollProg = 0;
    let visible = true;
    let rafId = null;

    const mouse = { x: -9999, y: -9999, active: false };

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      gap = W < 640 ? 26 : W < 1100 ? 30 : 34;
      dots = [];

      const cx = W / 2;
      const cy = H * 0.44;

      for (let y = gap / 2; y < H; y += gap) {
        for (let x = gap / 2; x < W; x += gap) {
          const d = Math.hypot(x - cx, y - cy);
          dots.push({ x, y, d, phase: d * 0.014 });
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      const time = reduce ? 0 : t;
      const cx = W / 2;
      const cy = H * 0.44;

      for (let i = 0; i < dots.length; i++) {
        const p = dots[i];

        // onda base
        const wave = Math.sin(p.phase - time * 1.25) * 0.5 + 0.5;

        // halo alrededor del cursor de luz
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const md = Math.hypot(dx, dy);
        const influence = mouse.active ? Math.max(0, 1 - md / 190) : 0;

        // separación radial desde el centro
        const spread = 1 + scrollProg * 0.35;
        let x = cx + (p.x - cx) * spread;
        let y = cy + (p.y - cy) * spread;

        if (influence > 0) {
          const push = influence * influence * 26;
          x += (dx / (md || 1)) * push;
          y += (dy / (md || 1)) * push;
        }

        const r = 0.75 + wave * 1.5 + influence * 2.6;
        const a = 0.10 + wave * 0.34 + influence * 0.55;

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(242,242,237,${Math.min(a, 0.95)})`;
        ctx.fill();
      }

      if (!reduce && visible && !document.hidden) {
        t += 0.008;
        rafId = requestAnimationFrame(draw);
      }
    }

    function start() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(draw);
    }

    resize();
    start();

    let resizeTimer;
    addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { resize(); if (reduce) draw(); }, 140);
    });

    addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.active = e.clientY < r.bottom && e.clientY > r.top;
    });

    addEventListener('mouseleave', () => { mouse.active = false; });

    addEventListener('scroll', () => {
      scrollProg = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
    }, { passive: true });

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !reduce) start();
    }, { threshold: 0 }).observe(canvas);

    if (reduce) draw();
  })();

  /* ─────────────────────────────────────────
     3. Split text + intro
     ───────────────────────────────────────── */
  const splitTargets = document.querySelectorAll('[data-split]');

  splitTargets.forEach((el) => {
    const lines = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = lines
      .map((line) => {
        const chars = [...line]
          .map((c) => (c === ' ' ? '<span class="ch">&nbsp;</span>' : `<span class="ch">${c}</span>`))
          .join('');
        return `<span class="line"><span class="line-inner">${chars}</span></span>`;
      })
      .join('');
  });

  if (hasGSAP && !reduce) {
    gsap.set('.hero .ch', { yPercent: 118 });
    gsap.set('.hero-foot, .eyebrow', { opacity: 0, y: 18 });

    let started = false;
    const playIntro = () => {
      if (started) return;
      started = true;
      const tl = gsap.timeline({ delay: 0.05 });
      tl.to('.hero .ch', {
        yPercent: 0,
        duration: 1.15,
        ease: 'expo.out',
        stagger: 0.028,
      })
        .to('.eyebrow', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 0.1)
        .to('.hero-foot', { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, 0.4);
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(playIntro);
    }
    // red de seguridad: si las fuentes tardan, no dejamos el hero oculto
    setTimeout(playIntro, 1200);
  } else {
    document.querySelectorAll('.hero .ch').forEach((c) => (c.style.transform = 'none'));
  }

  /* ─────────────────────────────────────────
     4. Hero con scroll (pin + escala)
     ───────────────────────────────────────── */
  if (hasST && !reduce) {
    gsap.timeline({
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: '+=95%',
        pin: true,
        pinSpacing: true,
        scrub: 1,
        anticipatePin: 1,
      },
    })
      .to('.hero .line-inner', { yPercent: -12, scale: 0.92, opacity: 0.18, ease: 'none', transformOrigin: '50% 60%' }, 0)
      .to('.hero-foot, .eyebrow', { opacity: 0, y: -18, ease: 'none' }, 0)
      .to('#dots', { opacity: 0.22, ease: 'none' }, 0);
  }

  /* ─────────────────────────────────────────
     5. Nav + barra de progreso
     ───────────────────────────────────────── */
  const nav = document.querySelector('.nav');
  const bar = document.getElementById('progressBar');

  const onScroll = () => {
    if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 20);
    if (bar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ─────────────────────────────────────────
     6. Reveals genéricos
     ───────────────────────────────────────── */
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const siblings = [...(el.parentElement?.children || [])]
          .filter((n) => n.hasAttribute('data-reveal'));
        const i = Math.max(0, siblings.indexOf(el));
        el.style.transitionDelay = `${Math.min(i * 80, 240)}ms`;
        el.classList.add('is-in');
        revealObserver.unobserve(el);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  );
  document.querySelectorAll('[data-reveal]').forEach((el) => revealObserver.observe(el));

  // reveals automáticos para bloques que no llevan el atributo en el HTML
  document
    .querySelectorAll('.section-head, .about-cell, .contact-kicker, .contact-links, .colophon, .work-list')
    .forEach((el) => {
      el.setAttribute('data-reveal', '');
      revealObserver.observe(el);
    });

  /* ─────────────────────────────────────────
     7. Statement palabra por palabra
     ───────────────────────────────────────── */
  document.querySelectorAll('[data-words]').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words
      .map((w) => `<span class="w"><span>${w}</span></span>`)
      .join(' ');

    if (hasST && !reduce) {
      gsap.set(el.querySelectorAll('.w > span'), { yPercent: 105 });
      ScrollTrigger.create({
        trigger: el,
        start: 'top 82%',
        once: true,
        onEnter: () => {
          gsap.to(el.querySelectorAll('.w > span'), {
            yPercent: 0,
            duration: 1,
            ease: 'expo.out',
            stagger: 0.045,
          });
        },
      });
    } else {
      el.querySelectorAll('.w > span').forEach((s) => (s.style.transform = 'none'));
    }
  });

  /* ─────────────────────────────────────────
     8. Preview de proyectos
     ───────────────────────────────────────── */
  (function workPreview() {
    const stack = document.querySelector('.preview-stack');
    if (!stack || !finePointer || !hasGSAP) return;

    const rows = [...document.querySelectorAll('[data-preview]')];
    const items = [...stack.querySelectorAll('[data-preview-item]')];
    const list = document.querySelector('.work-list');

    gsap.set(stack, { xPercent: -50, yPercent: -58, x: innerWidth / 2, y: innerHeight / 2 });

    const xTo = gsap.quickTo(stack, 'x', { duration: 0.55, ease: 'power3' });
    const yTo = gsap.quickTo(stack, 'y', { duration: 0.55, ease: 'power3' });

    addEventListener('mousemove', (e) => {
      xTo(e.clientX);
      yTo(e.clientY);
    });

    rows.forEach((row) => {
      row.addEventListener('mouseenter', () => {
        const idx = Number(row.dataset.preview);
        items.forEach((it) => it.classList.toggle('is-active', Number(it.dataset.previewItem) === idx));
        stack.classList.add('is-on');
      });
    });

    list?.addEventListener('mouseleave', () => stack.classList.remove('is-on'));
  })();

  /* ─────────────────────────────────────────
     8b. Filas clickeables + portadas de Unity
     ───────────────────────────────────────── */
  document.querySelectorAll('.work-row').forEach((row) => {
    const primary = row.querySelector('.work-title[href]');
    if (!primary) return;
    row.style.cursor = 'pointer';
    row.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      if (String(window.getSelection()).length) return;
      window.open(primary.href, '_blank', 'noopener');
    });
  });

  // si no existe img/unity/01.png intenta .jpg y, si tampoco, deja el degradado
  document.querySelectorAll('.preview-cell img').forEach((img) => {
    const fallback = () => {
      if (!img.dataset.fallback && /\.png$/i.test(img.src)) {
        img.dataset.fallback = '1';
        img.src = img.src.replace(/\.png$/i, '.jpg');
      } else {
        img.remove();
      }
    };
    img.addEventListener('error', fallback);
    if (img.complete && img.naturalWidth === 0) fallback();
  });

  /* ─────────────────────────────────────────
     9. Scramble text
     ───────────────────────────────────────── */
  (function scrambleText() {
    const CHARS = '!<>-_\\/[]{}=+*^?#01';
    let timers = new WeakMap();

    function scramble(el) {
      if (timers.has(el) || el.children.length) return;
      const final = el.dataset.text || el.textContent;
      el.dataset.text = final;

      let frame = 0;
      const total = 11;

      const id = setInterval(() => {
        const revealed = Math.floor((frame / total) * final.length);
        el.textContent = [...final]
          .map((c, i) => (i < revealed || c === ' ' ? c : CHARS[(Math.random() * CHARS.length) | 0]))
          .join('');
        frame++;
        if (frame > total) {
          clearInterval(id);
          el.textContent = final;
          timers.delete(el);
        }
      }, 26);

      timers.set(el, id);
    }

    document.querySelectorAll('[data-scramble]').forEach((el) => {
      el.addEventListener('mouseenter', () => scramble(el));
    });
  })();

  /* ─────────────────────────────────────────
     10. Cursor
     ───────────────────────────────────────── */
  if (finePointer) {
    const dot = document.getElementById('cursor');
    const ring = document.getElementById('cursorRing');

    if (dot && ring) {
      document.body.classList.add('is-hovering-cursor');

      let mx = innerWidth / 2, my = innerHeight / 2;
      let rx = mx, ry = my;

      addEventListener('mousemove', (e) => {
        mx = e.clientX;
        my = e.clientY;
        document.body.classList.add('cursor-ready');
        dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%,-50%)`;
      });

      const tick = () => {
        rx += (mx - rx) * 0.16;
        ry += (my - ry) * 0.16;
        ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
        requestAnimationFrame(tick);
      };
      tick();

      const interactive = 'a, button, [data-cursor]';
      document.querySelectorAll(interactive).forEach((el) => {
        el.addEventListener('mouseenter', () => ring.classList.add('is-active'));
        el.addEventListener('mouseleave', () => ring.classList.remove('is-active'));
      });
    }
  }

  /* ─────────────────────────────────────────
     11. Botón magnético
     ───────────────────────────────────────── */
  document.querySelectorAll('.magnetic').forEach((el) => {
    if (!finePointer || !hasGSAP || reduce) return;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });

    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.12);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.22);
    });
    el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
  });

  /* ─────────────────────────────────────────
     12. Refresco al cargar fuentes / imágenes
     ───────────────────────────────────────── */
  if (hasST) {
    window.addEventListener('load', () => ScrollTrigger.refresh());
    document.fonts?.ready?.then(() => ScrollTrigger.refresh());
  }
})();
