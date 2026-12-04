import Reveal from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes';

import 'reveal.js/reset.css';
import 'reveal.js/reveal.css';
import 'reveal.js/theme/black.css';

import '../css/style.css';

const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 640;

const CHAPTER_COLORS = {
  intro: [245, 158, 11],
  theory: [245, 158, 11],
  analysis: [234, 179, 8],
  practice: [52, 211, 153],
  wrap: [217, 119, 6],
};

const CHAPTER_LABELS = {
  intro: 'ВВЕДЕНИЕ',
  theory: 'ТЕОРИЯ',
  analysis: 'АНАЛИЗ',
  practice: 'ПРАКТИКА',
  wrap: 'ИТОГИ',
};

function currentAccent() {
  const ch = root.dataset.chapter || 'theory';
  return CHAPTER_COLORS[ch] || CHAPTER_COLORS.theory;
}

/* =========================================================
   1. ЗВУКОВЫЕ ЭФФЕКТЫ (Web Audio API)
   ========================================================= */
const sfx = (() => {
  let ctx = null;
  let muted = false;

  const ensureCtx = () => {
    if (muted || prefersReduced) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const tone = (freq, dur, type = 'sine', vol = 0.045, delay = 0, endFreq = null) => {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  return {
    tick: () => tone(540, 0.045, 'triangle', 0.03),
    step: () => tone(660, 0.055, 'sine', 0.035),
    chapter: () => {
      tone(440, 0.09, 'sine', 0.04, 0);
      tone(587.33, 0.13, 'sine', 0.04, 0.065);
    },
    right: () => {
      tone(523.25, 0.09, 'triangle', 0.05, 0);
      tone(783.99, 0.16, 'triangle', 0.05, 0.08);
    },
    wrong: () => tone(210, 0.19, 'sawtooth', 0.04, 0, 140),
    toggle: () => {
      muted = !muted;
      if (!muted) {
        ensureCtx();
        tone(587.33, 0.08, 'sine', 0.045);
      }
      return muted;
    },
  };
})();

/* =========================================================
   2. СЧЁТЧИКИ
   ========================================================= */
function animateCounters(slide) {
  if (!slide) return;
  slide.querySelectorAll('.count').forEach((el) => {
    const raw = el.dataset.target || el.textContent.trim();
    const target = parseFloat(raw.replace(',', '.'));
    if (Number.isNaN(target)) return;
    if (!el.dataset.target) el.dataset.target = raw;

    const isFloat = String(raw).includes('.') || String(raw).includes(',');
    if (prefersReduced) {
      el.textContent = isFloat ? target.toFixed(1) : String(Math.round(target));
      return;
    }

    const dur = 680;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = target * eased;
      el.textContent = isFloat ? val.toFixed(1) : String(Math.round(val));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = isFloat ? target.toFixed(1) : String(Math.round(target));
    };
    requestAnimationFrame(step);
  });
}

/* =========================================================
   3. ИНТЕРАКТИВНЫЙ ФОН (ЧАСТИЦЫ + СЕТЬ СВЯЗЕЙ)
   ========================================================= */
function initBackdrop() {
  const canvas = document.getElementById('fx-canvas');
  if (!canvas || prefersReduced) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const mouse = { x: -9999, y: -9999, active: false };
  const COUNT = isMobile ? 28 : 54;
  const LINK_DIST = isMobile ? 105 : 138;
  const pts = [];
  let rafId = null;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const p of pts) {
      p.x = Math.min(Math.max(0, p.x), innerWidth);
      p.y = Math.min(Math.max(0, p.y), innerHeight);
    }
  };

  const seed = () => {
    pts.length = 0;
    for (let i = 0; i < COUNT; i++) {
      pts.push({
        x: Math.random() * innerWidth,
        y: Math.random() * innerHeight,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: Math.random() * 1.8 + 1.1,
        a: Math.random() * 0.45 + 0.2,
      });
    }
  };

  resize();
  seed();
  addEventListener('resize', resize, { passive: true });
  addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }, { passive: true });
  addEventListener('pointerleave', () => {
    mouse.active = false;
  }, { passive: true });

  const frame = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const [r, g, b] = currentAccent();

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > innerWidth) p.vx *= -1;
      if (p.y < 0 || p.y > innerHeight) p.vy *= -1;

      if (mouse.active) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < 120) {
          const force = (120 - d) / 120;
          p.x += (dx / d) * force * 0.9;
          p.y += (dy / d) * force * 0.9;
        }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${r},${g},${b},${p.a})`;
      ctx.fill();

      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < LINK_DIST) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(${r},${g},${b},${(1 - d / LINK_DIST) * 0.14})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    rafId = requestAnimationFrame(frame);
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !rafId) {
      rafId = requestAnimationFrame(frame);
    }
  });

  rafId = requestAnimationFrame(frame);
}

/* =========================================================
   4. ПОВЕРХНОСТНЫЕ ЭФФЕКТЫ (ВОЛНЫ И ИСКРЫ)
   ========================================================= */
const fx = (() => {
  if (prefersReduced || isMobile) {
    return { burst: () => {}, ripple: () => {} };
  }
  const canvas = document.getElementById('fx-top');
  if (!canvas) return { burst: () => {}, ripple: () => {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { burst: () => {}, ripple: () => {} };

  const sparks = [];
  const rings = [];
  let rafId = null;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize, { passive: true });

  const ensureLoop = () => {
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const tick = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const [r, g, b] = currentAccent();

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.rad += (rg.max - rg.rad) * 0.16;
      rg.alpha *= 0.88;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.rad, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${r},${g},${b},${rg.alpha})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (rg.alpha < 0.025) rings.splice(i, 1);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.14;
      s.vx *= 0.96;
      s.life -= 1;
      const a = Math.max(0, s.life / s.max);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.color || `rgba(${r},${g},${b},${a})`;
      ctx.fill();
      if (s.life <= 0) sparks.splice(i, 1);
    }

    if (sparks.length || rings.length) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
  };

  return {
    ripple(x, y) {
      rings.push({ x, y, rad: 4, max: 54, alpha: 0.55 });
      ensureLoop();
    },
    burst(x, y, count = 20, good = true) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 2.2 + Math.random() * 4.5;
        const life = 26 + Math.floor(Math.random() * 18);
        const color = good
          ? (i % 2 ? 'rgba(52,211,153,0.95)' : 'rgba(245,158,11,0.95)')
          : 'rgba(251,113,133,0.95)';
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.4,
          r: 2 + Math.random() * 2.2,
          life,
          max: life,
          color,
        });
      }
      ensureLoop();
    },
  };
})();

/* =========================================================
   5. ХРОНОМЕТРАЖ ДОКЛАДА (T)
   ========================================================= */
function initTimer(chip) {
  if (!chip) return;
  let sec = 0;
  let running = false;
  let iv = null;

  const render = () => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    chip.textContent = `${m}:${s}`;
  };

  const toggle = () => {
    running = !running;
    chip.classList.toggle('is-hidden', !running && sec === 0);
    if (running) {
      iv = setInterval(() => {
        sec += 1;
        render();
      }, 1000);
    } else {
      clearInterval(iv);
      iv = null;
    }
    render();
  };

  chip.addEventListener('click', toggle);
  addEventListener('keydown', (e) => {
    if (e.key === 't' || e.key === 'T' || e.key === 'е' || e.key === 'Е') toggle();
  });
}

/* =========================================================
   6. КАЛЬКУЛЯТОР УЯЗВИМОСТИ СХЕМЫ
   ========================================================= */
function initRiskCalc() {
  const pInput = document.getElementById('r-p');
  const iInput = document.getElementById('r-i');
  if (!pInput || !iInput) return;

  const pVal = document.getElementById('r-p-val');
  const iVal = document.getElementById('r-i-val');
  const scoreEl = document.getElementById('r-score');
  const levelEl = document.getElementById('r-level');
  const meterEl = document.getElementById('r-meter');
  const stratEl = document.getElementById('r-strat');
  const box = document.querySelector('.calc-result');

  const LEVELS = [
    { max: 4, cls: 'lvl-low', name: 'Низкий', strat: 'Низкий риск компрометации: схема усилена раундами/подстановкой и проверена на граничных случаях.' },
    { max: 11, cls: 'lvl-mid', name: 'Средний', strat: 'Умеренный риск: подходит для учебных опытов, но требует явного padding и контроля длины ключа.' },
    { max: 19, cls: 'lvl-high', name: 'Высокий', strat: 'Высокий риск: сохранение частот и структуры текста облегчает криптоанализ при перехвате.' },
    { max: 25, cls: 'lvl-crit', name: 'Критический', strat: 'Критический риск: чистая перестановка не защищает важные данные — используйте современные алгоритмы.' },
  ];

  const update = () => {
    const p = Number(pInput.value);
    const im = Number(iInput.value);
    if (pVal) pVal.textContent = String(p);
    if (iVal) iVal.textContent = String(im);
    const score = p * im;
    if (scoreEl) scoreEl.textContent = String(score);
    const lvl = LEVELS.find((l) => score <= l.max) || LEVELS[LEVELS.length - 1];
    if (levelEl) levelEl.textContent = lvl.name;
    if (stratEl) stratEl.textContent = lvl.strat;
    if (box) box.className = `glass-card calc-result ${lvl.cls}`;
    if (meterEl) meterEl.style.width = `${(score / 25) * 100}%`;
  };

  pInput.addEventListener('input', update);
  iInput.addEventListener('input', update);
  document.querySelectorAll('.preset[data-p]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pInput.value = btn.dataset.p;
      iInput.value = btn.dataset.i;
      update();
      sfx.tick();
    });
  });
  update();
}

/* =========================================================
   7. ИНТЕРАКТИВНЫЙ КВИЗ
   ========================================================= */
const QUIZ = [
  {
    q: 'Какое свойство характерно для классического шифра перестановки?',
    opts: [
      'Изменяется порядок символов, но частотный состав исходного алфавита сохраняется',
      'Каждый символ заменяется на случайный байт из другого алфавита',
      'Шифртекст всегда короче исходного сообщения в два раза',
    ],
    right: 0,
    exp: 'Перестановка переставляет позиции элементов, не меняя сами символы (с учётом правил дополнения).',
  },
  {
    q: 'Почему шифр перестановки в чистом виде уязвим при криптоанализе?',
    opts: [
      'Потому что его невозможно расшифровать даже при известном ключе',
      'Из-за сохранения частот/длины, структуры сетки и уязвимости к атаке на известном открытом тексте',
      'Потому что перестановка работает только с числами',
    ],
    right: 1,
    exp: 'Зная фрагмент открытого текста или анализируя длину/сетку, криптоаналитик может восстановить порядок позиций.',
  },
  {
    q: 'Зачем в современных алгоритмах перестановку сочетают с заменой и раундами?',
    opts: [
      'Чтобы убрать необходимость использовать секретный ключ',
      'Чтобы совместить нелинейную подстановку и рассеивание влияния элементов по блоку',
      'Чтобы увеличить размер каждого символа до 1 килобайта',
    ],
    right: 1,
    exp: 'Замена нарушает линейность и частотные связи, а перестановка рассеивает изменения по всему блоку.',
  },
  {
    q: 'Какая ошибка чаще всего возникает при реализации табличных или столбцовых перестановок?',
    opts: [
      'Неоднозначное дополнение (padding) пустых ячеек или ошибка при формировании порядка ключа',
      'Слишком высокая стойкость к перебору ключей',
      'Невозможность записать текст в таблицу',
    ],
    right: 0,
    exp: 'Без чёткого правила дополнения и корректного ключа дешифрование может дать лишние символы или нарушить обратимость.',
  },
];

function shuffleQuestion(item) {
  const order = item.opts.map((_, i) => i).sort(() => Math.random() - 0.5);
  return {
    ...item,
    opts: order.map((i) => item.opts[i]),
    right: order.indexOf(item.right),
  };
}

function initQuiz(deck) {
  const el = document.getElementById('quiz-app');
  if (!el) return;

  let questions = QUIZ.map(shuffleQuestion);
  let idx = 0;
  let score = 0;
  let answered = false;

  const render = () => {
    if (idx >= questions.length) {
      el.innerHTML = `
        <div class="quiz-q">Результат: ${score} из ${questions.length}</div>
        <p>Отличная проверка свойств и применения шифров перестановки.</p>
        <div class="quiz-foot">
          <button type="button" class="preset" id="q-retry">Пройти ещё раз</button>
          <button type="button" class="preset" id="q-next-slide">К источникам →</button>
        </div>`;
      return;
    }

    const item = questions[idx];
    answered = false;
    el.innerHTML = `
      <span class="mono-tag">ВОПРОС ${idx + 1} / ${questions.length} · БАЛЛОВ: ${score}</span>
      <div class="quiz-q">${item.q}</div>
      <div class="quiz-opts">
        ${item.opts.map((opt, i) => `<button type="button" class="quiz-opt" data-i="${i}">${opt}</button>`).join('')}
      </div>
      <div class="quiz-exp" id="q-exp"></div>
      <div class="quiz-foot">
        <span></span>
        <button type="button" class="preset" id="q-next" disabled>Далее →</button>
      </div>`;
  };

  el.addEventListener('click', (e) => {
    const retryBtn = e.target.closest('#q-retry');
    if (retryBtn) {
      questions = QUIZ.map(shuffleQuestion);
      idx = 0;
      score = 0;
      answered = false;
      render();
      sfx.tick();
      return;
    }

    const nextSlideBtn = e.target.closest('#q-next-slide');
    if (nextSlideBtn) {
      deck.next();
      sfx.step();
      return;
    }

    const nextQBtn = e.target.closest('#q-next:not(:disabled)');
    if (nextQBtn) {
      idx += 1;
      render();
      sfx.step();
      return;
    }

    const optBtn = e.target.closest('.quiz-opt:not(:disabled)');
    if (!optBtn || answered || idx >= questions.length) return;

    answered = true;
    const item = questions[idx];
    const pick = Number(optBtn.dataset.i);
    const ok = pick === item.right;
    if (ok) score += 1;

    el.querySelectorAll('.quiz-opt').forEach((b, i) => {
      b.disabled = true;
      if (i === item.right) b.classList.add('is-right');
      else if (i === pick) b.classList.add('is-wrong');
    });

    const exp = el.querySelector('#q-exp');
    if (exp) {
      exp.innerHTML = `<strong>${ok ? 'Верно.' : 'Не совсем.'}</strong> ${item.exp}`;
    }

    const nextBtn = el.querySelector('#q-next');
    if (nextBtn) nextBtn.disabled = false;

    if (ok) {
      sfx.right();
      fx.burst(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, 18, true);
    } else {
      sfx.wrong();
      fx.burst(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, 12, false);
    }
  });

  render();
}

/* =========================================================
   8. ИНИЦИАЛИЗАЦИЯ REVEAL И ИНТЕРФЕЙСА
   ========================================================= */
function initPresentation() {
  const deck = new Reveal({
    controls: true,
    controlsTutorial: false,
    progress: true,
    slideNumber: 'c/t',
    hash: true,
    history: false,
    center: true,
    transition: 'slide',
    transitionSpeed: 'default',
    backgroundTransition: 'fade',
    width: 1280,
    height: 760,
    margin: 0.04,
    minScale: 0.2,
    maxScale: 2.0,
    keyboard: true,
    overview: true,
    touch: true,
    plugins: [RevealNotes],
  });

  let hudStatusEl = null;
  let prevIdx = { h: 0, v: 0, f: -1 };

  const updateHudStatus = () => {
    if (!hudStatusEl) return;
    const idx = deck.getState().indexh + 1;
    const total = deck.getTotalSlides();
    const ch = CHAPTER_LABELS[root.dataset.chapter] || 'ТЕОРИЯ';
    hudStatusEl.innerHTML = `<b></b>${ch} // СЛАЙД ${String(idx).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  };

  const setChapter = (ch) => {
    const prev = root.dataset.chapter;
    const next = ch || 'theory';
    root.dataset.chapter = next;
    document.querySelectorAll('.chapter-nav button').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.ch === next);
    });
    updateHudStatus();
    if (prev && prev !== next) sfx.chapter();
  };

  const syncSlide = (slide) => {
    if (!slide) return;
    setChapter(slide.dataset.chapter || 'theory');
    animateCounters(slide);
  };

  deck.on('ready', (ev) => {
    syncSlide(ev.currentSlide);
    const st = deck.getState();
    prevIdx = { h: st.indexh, v: st.indexv, f: st.indexf ?? -1 };
  });

  deck.on('slidechanged', (ev) => {
    syncSlide(ev.currentSlide);
    const st = deck.getState();
    const curF = st.indexf ?? -1;
    if (st.indexh !== prevIdx.h || st.indexv !== prevIdx.v) sfx.step();
    else if (curF !== prevIdx.f) sfx.tick();
    prevIdx = { h: st.indexh, v: st.indexv, f: curF };
  });

  deck.on('fragmentshown', () => {
    sfx.tick();
    updateHudStatus();
  });

  deck.on('fragmenthidden', () => {
    sfx.tick();
    updateHudStatus();
  });

  deck.initialize().then(() => {
    const nav = document.createElement('nav');
    nav.className = 'chapter-nav';
    nav.setAttribute('aria-label', 'Разделы презентации');
    nav.innerHTML = [
      ['theory', 'Теория'],
      ['analysis', 'Анализ'],
      ['practice', 'Практика'],
      ['wrap', 'Итоги'],
    ].map(([id, label]) => `<button type="button" data-ch="${id}">${label}</button>`).join('');

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-ch]');
      if (!btn) return;
      const ch = btn.dataset.ch;
      const slides = deck.getSlides();
      const targetIdx = slides.findIndex((s) => s.dataset.chapter === ch);
      if (targetIdx >= 0) {
        deck.slide(targetIdx);
        sfx.step();
      }
    });
    document.body.appendChild(nav);

    const sfxBtn = document.createElement('button');
    sfxBtn.type = 'button';
    sfxBtn.className = 'sfx-btn';
    sfxBtn.title = 'Звуковые эффекты (клавиша M)';
    sfxBtn.textContent = 'SFX: ON';
    const toggleAudio = () => {
      const muted = sfx.toggle();
      sfxBtn.classList.toggle('is-muted', muted);
      sfxBtn.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
    };
    sfxBtn.addEventListener('click', toggleAudio);
    addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') toggleAudio();
    });
    document.body.appendChild(sfxBtn);

    const timerChip = document.createElement('button');
    timerChip.type = 'button';
    timerChip.className = 'timer-chip is-hidden';
    timerChip.title = 'Таймер выступления (клавиша T)';
    timerChip.textContent = '00:00';
    document.body.appendChild(timerChip);
    initTimer(timerChip);

    hudStatusEl = document.createElement('div');
    hudStatusEl.className = 'hud-status';
    document.body.appendChild(hudStatusEl);

    document.querySelectorAll('.agenda-item[data-goto]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const id = link.dataset.goto;
        const slides = deck.getSlides();
        const idx = slides.findIndex((s) => s.id === id);
        if (idx >= 0) {
          deck.slide(idx);
          sfx.step();
        }
      });
    });

    if (!prefersReduced && !isMobile) {
      addEventListener('pointermove', (e) => {
        const x = (e.clientX / innerWidth - 0.5) * 2;
        const y = (e.clientY / innerHeight - 0.5) * 2;
        root.style.setProperty('--px', x.toFixed(3));
        root.style.setProperty('--py', y.toFixed(3));
      }, { passive: true });
    }

    if (!prefersReduced) {
      document.addEventListener('pointermove', (e) => {
        const card = e.target.closest('.glass-card, .mini-card, .ir-step, .chain-node, .summary-item, .pyramid-layer, .flow-node');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }, { passive: true });
    }

    document.addEventListener('pointerdown', (e) => {
      if (prefersReduced || isMobile) return;
      if (e.target.closest('button, a, input')) return;
      fx.ripple(e.clientX, e.clientY);
    }, { passive: true });

    initRiskCalc();
    initQuiz(deck);
    initBackdrop();
    syncSlide(deck.getCurrentSlide());
  });
}

initPresentation();