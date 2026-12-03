// Years of experience, counted from the start year in data-since.
document.querySelectorAll('[data-since]').forEach(el => {
  el.textContent = new Date().getFullYear() - Number(el.dataset.since);
});

const SLIDE_MS = 3500; // time each screenshot (and, in a closed card, each sentence) stays on screen

// Project cards: a slideshow of the logo (over a blurred screenshot) and the
// screenshots, plus the sentences crossfading one at a time on their own timer.
// Hover stops the slideshow on the logo; click opens the card in the popup,
// where each screenshot highlights the sentence it belongs to (data-img).
document.querySelectorAll('.card').forEach(card => {
  const media = card.querySelector('.media');
  const bullets = [...card.querySelectorAll('.bullets > li')];
  if (!media) return;

  // A video id replaces the slideshow.
  const yt = (media.dataset.youtube || '').trim();
  if (yt) {
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt) + '?rel=0';
    f.title = media.dataset.label || 'Video';
    f.loading = 'lazy';
    f.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture';
    f.allowFullscreen = true;
    media.appendChild(f);
  }

  // Slides: the logo first, then every screenshot (bullet images for commercial
  // cards, data-imgs for static ones). Static cards show all text always.
  const isStatic = card.classList.contains('static');
  const mediaImgs = (media.dataset.imgs || '').split(',').map(s => s.trim()).filter(Boolean);
  const slides = [{ logo: true, bullet: -1 }];
  const seen = new Set();
  const add = (src, bullet) => { if (!seen.has(src)) { seen.add(src); slides.push({ src, bullet }); } };
  if (isStatic) {
    mediaImgs.forEach(src => add(src, -1));
  } else {
    bullets.forEach((li, i) => {
      (li.dataset.img || '').split(',').map(s => s.trim()).filter(Boolean).forEach(src => add(src, i));
    });
  }

  const logoSrc = media.dataset.logo;
  const bgSrc = media.dataset.bg || mediaImgs[0];
  const makeLogoSlide = () => {
    const s = document.createElement('div');
    s.className = 'slide logo-slide';
    if (bgSrc) {
      const bg = document.createElement('img');
      bg.className = 'bg'; bg.src = bgSrc; bg.alt = ''; bg.loading = 'lazy';
      s.appendChild(bg);
    }
    if (logoSrc) {
      const lg = document.createElement('img');
      lg.className = 'logo-img'; lg.src = logoSrc; lg.alt = media.dataset.label || '';
      s.appendChild(lg);
    } else {
      const t = document.createElement('span');
      t.className = 'logo-text'; t.textContent = media.dataset.label || '';
      s.appendChild(t);
    }
    return s;
  };

  if (!yt) {
    slides.forEach(sl => {
      if (sl.logo) { sl.el = makeLogoSlide(); }
      else {
        sl.el = document.createElement('div');
        sl.el.className = 'slide';
        const im = document.createElement('img');
        im.src = sl.src; im.alt = media.dataset.label || ''; im.loading = 'lazy';
        sl.el.appendChild(im);
      }
      media.appendChild(sl.el);
    });
  }

  let cur = 0, timer = null, tcur = 0, hovering = false, dots = null, tdots = null;
  const many = !yt && slides.length > 1;
  const isOpen = () => card.classList.contains('open');

  const setActive = (i) => bullets.forEach((li, j) => li.classList.toggle('active', j === i));
  const show = (n) => {
    cur = (n + slides.length) % slides.length;
    slides.forEach((s, i) => s.el && s.el.classList.toggle('on', i === cur));
    if (!isStatic && isOpen()) setActive(slides[cur].bullet);
    if (dots) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === cur));
  };
  const showText = (n) => {
    if (isStatic || !bullets.length) return;
    tcur = (n + bullets.length) % bullets.length;
    if (!isOpen()) setActive(tcur);
    if (tdots) [...tdots.children].forEach((d, i) => d.classList.toggle('on', i === tcur));
  };

  if (many) {
    const prev = document.createElement('button');
    const next = document.createElement('button');
    prev.className = 'nav-arrow prev'; prev.setAttribute('aria-label', 'Previous'); prev.textContent = '‹';
    next.className = 'nav-arrow next'; next.setAttribute('aria-label', 'Next'); next.textContent = '›';
    prev.addEventListener('click', e => { e.stopPropagation(); show(cur - 1); });
    next.addEventListener('click', e => { e.stopPropagation(); show(cur + 1); });
    dots = document.createElement('div');
    dots.className = 'dots';
    slides.forEach(() => dots.appendChild(document.createElement('i')));
    media.append(prev, next, dots);
  }

  const stop = () => clearInterval(timer);
  const restart = () => {
    stop();
    if (hovering) return; // crossfades only (no movement), so they run even under reduced motion
    // One tick moves the screenshot and the sentence together, so they fade in step.
    const textToo = !isStatic && bullets.length > 1;
    if (many || textToo) timer = setInterval(() => {
      if (many) show(cur + 1);
      if (textToo && !isOpen()) showText(tcur + 1);
    }, SLIDE_MS);
  };

  // Hover: stop on the logo (and on the current sentence). Arrows still work.
  card.addEventListener('mouseenter', () => { hovering = true; stop(); if (!yt && !isOpen()) show(0); });
  card.addEventListener('mouseleave', () => { hovering = false; if (!isOpen()) showText(tcur); restart(); });

  // Commercial cards: "Click to read more" under the screenshot; click opens the
  // card, fully expanded, in a centred popup (see openPop below).
  if (!isStatic) card.classList.add('expandable');
  {
    let col = media.closest('.media-col');
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = isStatic ? 'Click to view screenshots' : 'Click to read more';
    if (!col) {
      col = document.createElement('div');
      col.className = 'media-col';
      media.replaceWith(col);
      col.append(media);
    }
    col.append(hint);
  }
  if (!isStatic) {
    const col = media.closest('.media-col');
    const links = card.querySelector('.card-body .links');
    if (links) col.appendChild(links); // links sit under the image
    // Sentence dots: one per sentence, the current one lit; click jumps to it.
    if (bullets.length > 1) {
      tdots = document.createElement('div');
      tdots.className = 'tdots';
      bullets.forEach((_, i) => {
        const d = document.createElement('button');
        d.type = 'button'; d.setAttribute('aria-label', `Sentence ${i + 1}`);
        d.addEventListener('click', e => { e.stopPropagation(); showText(i); });
        tdots.appendChild(d);
      });
      card.querySelector('.bullets').after(tdots);
    }
  }
  card.addEventListener('click', e => {
    if (isOpen() || e.target.closest('a, .nav-arrow, iframe, .tdots')) return;
    openPop(card, { show: () => show(Math.min(1, slides.length - 1)), step: d => show(cur + d) });
  });

  show(0);
  showText(0);
  restart();
});

// Project popup: the card itself moves into a centred overlay (so its slideshow
// keeps working) and goes back to its place in the grid when closed.
const pop = document.createElement('div');
pop.className = 'pop';
pop.setAttribute('role', 'dialog');
pop.setAttribute('aria-modal', 'true');
pop.innerHTML = '<button type="button" class="pop-x" aria-label="Close">×</button>';
document.body.appendChild(pop);
let popCard = null, popHolder = null, popCtl = null;
function openPop(card, ctl) {
  popHolder = document.createElement('div');
  popHolder.style.height = card.offsetHeight + 'px';
  card.replaceWith(popHolder);
  pop.appendChild(card);
  card.classList.add('open');
  popCard = card; popCtl = ctl;
  ctl.show();
  pop.classList.add('on');
  document.documentElement.classList.add('noscroll');
  pop.querySelector('.pop-x').focus({ preventScroll: true });
}
function closePop() {
  if (!popCard) return;
  popCard.classList.remove('open');
  popHolder.replaceWith(popCard);
  pop.classList.remove('on');
  document.documentElement.classList.remove('noscroll');
  popCard.dispatchEvent(new Event('mouseleave'));
  popCard = popHolder = popCtl = null;
}
pop.addEventListener('click', e => { if (e.target === pop || e.target.closest('.pop-x')) closePop(); });
document.addEventListener('keydown', e => {
  if (!popCard) return;
  if (e.key === 'Escape') closePop();
  else if (e.key === 'ArrowRight') popCtl.step(1);
  else if (e.key === 'ArrowLeft') popCtl.step(-1);
});

// References: click to zoom the recommendation image. It opens fitted to the
// screen; clicking the image toggles full width (scroll the overlay to read).
// ×, Esc or a click on the backdrop closes it; the page behind stays locked.
const zoom = document.createElement('div');
zoom.className = 'zoom';
zoom.innerHTML = '<img alt=""><button type="button" aria-label="Close">×</button>';
document.body.appendChild(zoom);
const zimg = zoom.querySelector('img');
const closeZoom = () => {
  if (!zoom.classList.contains('on')) return;
  zoom.classList.remove('on', 'full');
  document.documentElement.classList.remove('noscroll');
};
zoom.addEventListener('click', e => {
  if (e.target === zimg) { zoom.classList.toggle('full'); zoom.scrollTop = 0; return; }
  closeZoom();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeZoom(); });
document.querySelectorAll('a.ref').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  zimg.src = a.getAttribute('href');
  zimg.alt = a.querySelector('img')?.alt || '';
  zoom.classList.remove('full');
  zoom.scrollTop = 0;
  zoom.classList.add('on');
  document.documentElement.classList.add('noscroll');
}));
