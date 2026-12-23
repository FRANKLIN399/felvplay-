'use strict';

/* ════════════════════════════════════════
   StreamVault — script.js (corregido)
════════════════════════════════════════ */

const navbar   = document.getElementById('navbar');
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('navLinks');

const sections = document.querySelectorAll('section');
const navItems = document.querySelectorAll('.nav-link');

/* ── Smooth scroll para todos los links de ancla ── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  // Saltar los del navLinks (ya tienen su propio handler)
  if (navLinks.contains(a)) return;

  a.addEventListener('click', e => {
    const href = a.getAttribute('href');
    if (!href || href === '#') return;
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    const navH = navbar ? navbar.offsetHeight : 64;
    const top  = target.getBoundingClientRect().top + window.scrollY - navH;
    window.scrollTo({ top, behavior: 'smooth' });
  });
});

/* ── Navbar scroll ───────────────────────── */
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 10);
}, { passive: true });

/* ── Mobile menu ─────────────────────────── */
hamburger.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  hamburger.classList.toggle('active', open);
  document.body.style.overflow = open ? 'hidden' : '';
});

navLinks.querySelectorAll('a').forEach(a =>
  a.addEventListener('click', e => {
    const href = a.getAttribute('href');

    // Solo interceptar links de ancla (#seccion)
    if (href && href.startsWith('#')) {
      e.preventDefault();

      // 1. Cerrar menú primero
      navLinks.classList.remove('open');
      hamburger.classList.remove('active');
      document.body.style.overflow = '';

      // 2. Esperar a que termine la animación del menú, luego hacer scroll
      setTimeout(() => {
        const target = document.querySelector(href);
        if (target) {
          const navH = navbar ? navbar.offsetHeight : 64;
          const top  = target.getBoundingClientRect().top + window.scrollY - navH;
          window.scrollTo({ top, behavior: 'smooth' });
        }
      }, 350); // coincide con la duración del transition del menú
    }
  })
);

document.addEventListener('click', e => {
  if (!navbar.contains(e.target) && navLinks.classList.contains('open')) {
    navLinks.classList.remove('open');
    hamburger.classList.remove('active');
    document.body.style.overflow = '';
  }
});

/* ── Active nav on scroll ────────────────── */
sections.forEach(section => {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navItems.forEach(link => {
          link.classList.toggle(
            'active-link',
            link.getAttribute('href') === `#${entry.target.id}`
          );
        });
      }
    });
  }, { threshold: 0.4 });

  observer.observe(section);
});

/* ── Hero screen cycling animation ───────── */
const items   = document.querySelectorAll('.hsp-item');
const barFill = document.getElementById('hsBarFill');

let current  = 0;
let progress = 0;
const CYCLE_MS = 3000;
let lastTs = null;

function cycleHero(ts) {
  if (!lastTs) lastTs = ts;

  const delta = ts - lastTs;
  lastTs = ts;

  progress += delta;

  const pct = Math.min((progress / CYCLE_MS) * 100, 100);
  if (barFill) barFill.style.width = pct + '%';

  if (progress >= CYCLE_MS) {
    progress = 0;
    if (items.length) {
      items[current].classList.remove('active');
      current = (current + 1) % items.length;
      items[current].classList.add('active');
    }
  }

  requestAnimationFrame(cycleHero);
}

if (items.length) requestAnimationFrame(cycleHero);

/* ── Logo glow on hover ──────────────────── */
document.querySelectorAll('.logo').forEach(logo => {
  logo.addEventListener('mouseenter', () => {
    logo.style.filter = 'drop-shadow(0 0 8px rgba(244,81,30,0.8))';
  });
  logo.addEventListener('mouseleave', () => {
    logo.style.filter = '';
  });
});

/* ── Movie Frame (TMDB API dinámica) ────────── */
(function initMovieFrame() {
  const IMG_BASE   = 'https://image.tmdb.org/t/p/w500';

  // Mapa de IDs de género TMDB → etiqueta en español
  const GENRE_MAP = {
    28: 'ACCION', 12: 'AVENTURA', 16: 'ANIMACION', 35: 'COMEDIA',
    80: 'CRIMEN', 99: 'DOCUMENTAL', 18: 'DRAMA', 10751: 'FAMILIA',
    14: 'FANTASIA', 36: 'HISTORIA', 27: 'TERROR', 10402: 'MUSICA',
    9648: 'MISTERIO', 10749: 'ROMANCE', 878: 'SCI-FI', 10770: 'TV',
    53: 'THRILLER', 10752: 'BELICA', 37: 'WESTERN',
  };

  /* ── DOM ── */
  const wrap    = document.getElementById('tvPosterWrap');
  const img     = document.getElementById('tvPosterImg');
  const titleEl = document.getElementById('tvTitle');
  const genreEl = document.getElementById('tvGenre');
  const starsEl = document.getElementById('tvStars');
  const scoreEl = document.getElementById('tvScore');
  const barEl   = document.getElementById('tvProgressFill');
  const loadEl  = document.getElementById('tvLoading');
  const dotsEl  = document.getElementById('tvDots');

  if (!wrap || !img) return;

  /* ── Helpers ── */
  function toStars(score) {
    const n = parseFloat(score) || 0;
    const s = Math.round((n / 10) * 5);
    return '★'.repeat(Math.max(0, s)) + '☆'.repeat(Math.max(0, 5 - s));
  }

  function resetBar() {
    if (!barEl) return;
    barEl.style.transition = 'none';
    barEl.style.width = '0%';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      barEl.style.transition = 'width 6s linear';
      barEl.style.width = '100%';
    }));
  }

  function buildDots(total) {
    if (!dotsEl) return;
    dotsEl.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const d = document.createElement('span');
      d.className = 'tv-dot' + (i === 0 ? ' active' : '');
      d.addEventListener('click', () => goTo(i));
      dotsEl.appendChild(d);
    }
  }

  function setDot(idx) {
    if (!dotsEl) return;
    dotsEl.querySelectorAll('.tv-dot').forEach((d, i) =>
      d.classList.toggle('active', i === idx)
    );
  }

  /* ── Carrusel ── */
  let movies  = [];
  let current = 0;
  let timer   = null;

  function goTo(idx, fade = true) {
    const m = movies[idx];
    if (!m) return;
    current = idx;
    setDot(idx);
    resetBar();

    if (fade) {
      wrap.classList.add('fading');
      setTimeout(() => render(m), 400);
    } else {
      render(m);
    }
  }

  function render(m) {
    const newImg = new Image();
    newImg.onload = () => {
      img.src = newImg.src;
      wrap.classList.remove('fading');
    };
    newImg.onerror = () => {
      // Poster roto → siguiente
      movies.splice(current, 1);
      if (!movies.length) return;
      goTo(current % movies.length, false);
    };
    newImg.src = m.poster;

    if (titleEl) titleEl.textContent = m.title.toUpperCase();
    if (genreEl) genreEl.textContent = m.genre;
    if (scoreEl) scoreEl.textContent = m.score + ' / 10';
    if (starsEl) starsEl.textContent = toStars(m.score);
  }

  function startAuto() {
    clearInterval(timer);
    timer = setInterval(() => goTo((current + 1) % movies.length), 6000);
  }

  /* ── Fetch TMDB: películas populares (2 páginas = ~40 films) ── */
  async function loadMovies() {
    try {
      const pages = [1, 2];
      const results = await Promise.all(
        pages.map(p =>
          fetch(`/api/movies/popular?page=${p}`)
            .then(r => {
              if (!r.ok) throw new Error('Error al cargar películas');
              return r.json();
          })
        )
      );

      const all = results.flatMap(r => r.results || []);

      // Filtrar: solo los que tienen poster y puntuacion
      movies = all
        .filter(m => m.poster_path && m.vote_average > 0)
        .map(m => ({
          title:  m.title,
          genre:  GENRE_MAP[m.genre_ids?.[0]] || 'CINE',
          score:  m.vote_average.toFixed(1),
          poster: IMG_BASE + m.poster_path,
        }))
        .sort(() => Math.random() - 0.5);

      if (!movies.length) throw new Error('Sin resultados');

      if (loadEl) loadEl.classList.add('hidden');
      buildDots(movies.length);
      goTo(0, false);
      startAuto();

    } catch (err) {
      console.warn('TMDB error:', err);
      if (loadEl) loadEl.classList.add('hidden');
      if (titleEl) titleEl.textContent = 'ERROR AL CARGAR';
    }
  }

  // Mostrar spinner mientras carga
  if (loadEl) loadEl.classList.remove('hidden');
  loadMovies();

})();


if (window.innerWidth > 768) {
  const cursor = document.createElement('div');

  cursor.style.cssText = `
    position: fixed;
    left: -999px;
    top: -999px;
    width: 300px;
    height: 300px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(244,81,30,0.15), transparent 70%);
    pointer-events: none;
    transform: translate(-50%, -50%);
    z-index: 999;
    mix-blend-mode: screen;
    transition: opacity 0.2s;
  `;

  document.body.appendChild(cursor);

  window.addEventListener('mousemove', e => {
    cursor.style.left = e.clientX + 'px';
    cursor.style.top  = e.clientY + 'px';
  });
}


/* ═══════════════════════════════════════
   SUPABASE PRODUCTS (DINaMICO)
════════════════════════════════════════ */

const SUPABASE_URL = 'https://kafrkgqjmzbqwddmobzj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_jaPaWpGxkYhXN_HHvKA3JA_L9DUQOg6';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function loadProducts() {
  const container = document.getElementById('products-container');
  if (!container) return; // evita errores si no está la seccion

  const { data, error } = await supabaseClient
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) {
  console.error('SUPABASE ERROR:', error);
  container.innerHTML = '<p>No pudimos cargar los productos. Intenta más tarde.</p>';
  return;
}

  container.innerHTML = data.map(p => createCard(p)).join('');

  // IMPORTANTE: volver a activar el efecto tilt
  activateTilt();
}

// Convierte texto de la base de datos en texto seguro para HTML
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function createCard(p) {
  // Solo se aceptan colores en formato hexadecimal
  const color = /^#[0-9a-f]{3,8}$/i.test(p.accent_color) ? p.accent_color : '#3b82f6';

  const features = (p.features || [])
    .map(f => `<li>${escapeHtml(f)}</li>`)
    .join('');

  const title = `${p.name}${p.plan_type ? ` (${p.plan_type})` : ''}`;

  const whatsappText = encodeURIComponent(
    p.whatsapp_message || `Hola, quiero comprar ${p.name}`
  );

  return `
    <div class="pcard" style="--ac:${color}">
      <div class="pcard-glow"></div>
      <div class="pcard-top">
        <div class="pcard-logo">
          <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}">
        </div>
      </div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(p.description)}</p>
      <ul>${features}</ul>
      <div class="pcard-footer">
        <span>Desde <strong>$${Number(p.price).toLocaleString('es-CO')}</strong>/mes</span>
        <div class="btn-container">
          <a href="https://wa.me/573208339595?text=${whatsappText}" target="_blank" rel="noopener noreferrer">
            COMPRAR
          </a>
        </div>
      </div>
    </div>
  `;
}

/* reactivar efecto tilt para cards dinámicas */
function activateTilt() {
  document.querySelectorAll('.pcard').forEach(card => {
    card.addEventListener('mousemove', e => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform =
        `perspective(600px) rotateX(${y * -4}deg) rotateY(${x * 4}deg)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });
}

loadProducts();