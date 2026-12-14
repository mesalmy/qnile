/* QNile — site behaviour + Project Studio */
(function () {
  'use strict';

  /* ---------- header ---------- */
  var head = document.querySelector('.site-head');
  var onScroll = function () {
    if (!head) return;
    head.classList.toggle('is-stuck', window.scrollY > 24);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- mobile drawer ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var drawer = document.querySelector('.drawer');
  if (toggle && drawer) {
    toggle.addEventListener('click', function () {
      var open = drawer.classList.toggle('open');
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    drawer.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        drawer.classList.remove('open');
        document.body.classList.remove('nav-open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- reveal on scroll ---------- */
  var reveal = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && reveal.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveal.forEach(function (el) { io.observe(el); });
  } else {
    reveal.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- year ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- toast ---------- */
  var toastEl = document.createElement('div');
  toastEl.className = 'toast';
  document.body.appendChild(toastEl);
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  /* ---------- contact form ---------- */
  var form = document.querySelector('form[data-contact]');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var status = form.querySelector('.form-status');
      var btn = form.querySelector('button[type="submit"]');
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });
      if (!data.name || !data.email || !data.message) {
        status.textContent = 'Name, email and message are needed.';
        status.className = 'form-status err';
        return;
      }
      btn.disabled = true;
      status.textContent = 'Sending…';
      status.className = 'form-status';
      fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (res) {
          if (res && (res.success === 'true' || res.success === true)) {
            form.reset();
            status.textContent = 'Sent. We will come back to you within one working day.';
            status.className = 'form-status ok';
          } else {
            throw new Error((res && res.message) || 'failed');
          }
        })
        .catch(function () {
          status.innerHTML = 'The form did not go through. Email <a href="mailto:mesalmy@qnile.com" style="color:var(--accent)">mesalmy@qnile.com</a> or call +20 114 119 9214.';
          status.className = 'form-status err';
        })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ---------- project studio ---------- */
  var studio = document.querySelector('[data-studio]');
  if (!studio) return;

  var stage = studio.querySelector('.stage');
  var picker = studio.querySelector('.picker');
  var basket = studio.querySelector('.basket');
  var empty = studio.querySelector('.stage-empty');
  var counter = studio.querySelector('[data-count]');
  var specOut = studio.querySelector('[data-spec]');
  var shareBtn = studio.querySelector('[data-share]');
  var copyBtn = studio.querySelector('[data-copy]');
  var dlBtn = studio.querySelector('[data-download]');
  var mailBtn = studio.querySelector('[data-mail]');
  var clearBtn = studio.querySelector('[data-clear]');
  var swatches = studio.querySelectorAll('.sw');

  var PALETTE = {
    warm: { hex: '#ffcf9b', label: 'Warm white' },
    neutral: { hex: '#fff3e4', label: 'Neutral white' },
    cool: { hex: '#e6f2ff', label: 'Cool white' },
    cyan: { hex: '#3ce0d0', label: 'Cyan' },
    blue: { hex: '#3f7bff', label: 'Blue' },
    violet: { hex: '#a86bff', label: 'Violet' },
    magenta: { hex: '#ff5f96', label: 'Magenta' },
    amber: { hex: '#ffa53c', label: 'Amber' }
  };
  var activeColour = 'warm';
  var selected = null;
  var items = [];   // {code, qty, colour}

  function model(code) {
    var btn = picker.querySelector('[data-code="' + code + '"]');
    if (!btn) return null;
    return {
      code: code,
      family: btn.getAttribute('data-family'),
      power: parseFloat(btn.getAttribute('data-power')) || 1,
      angle: parseFloat(btn.getAttribute('data-angle')) || 45,
      img: btn.getAttribute('data-img'),
      pn: btn.getAttribute('data-pn'),
      spec: btn.getAttribute('data-spec')
    };
  }

  function intensity(power) {
    var v = Math.log10(1 + power) / Math.log10(1 + 240);
    return 0.24 + 0.55 * Math.min(1, Math.max(0.06, v));
  }

  function render() {
    stage.querySelectorAll('.fixture, .pool').forEach(function (n) { n.remove(); });
    var n = items.length;
    empty.style.display = n ? 'none' : 'grid';

    items.forEach(function (it, i) {
      var m = model(it.code);
      if (!m) return;
      var x = ((i + 0.5) / n) * 100;
      var col = PALETTE[it.colour] || PALETTE.warm;

      var beam = document.createElement('div');
      beam.className = 'beam';
      var spreadB = 0.5 + (m.angle / 120) * 1.25;
      var throwB = 60 * (1.15 - (m.angle / 120) * 0.55);
      beam.style.left = x + '%';
      beam.style.width = (26 * spreadB) + '%';
      beam.style.height = throwB + '%';
      beam.style.clipPath = 'polygon(46% 100%, 54% 100%, 100% 0%, 0% 0%)';
      beam.style.background = 'linear-gradient(to top, ' + col.hex + 'e6 0%, ' + col.hex + '55 45%, ' + col.hex + '00 92%)';
      beam.style.opacity = intensity(m.power) * 0.85;
      stage.appendChild(beam);

      var pool = document.createElement('div');
      pool.className = 'pool';
      var spread = 0.5 + (m.angle / 120) * 1.15;          // wider angle, wider pool
      var height = 1.25 - (m.angle / 120) * 0.72;          // wider angle, shorter throw
      var w = 22 * spread;
      var h = 34 * height;
      pool.style.left = x + '%';
      pool.style.width = w + '%';
      pool.style.height = h + '%';
      pool.style.bottom = '6%';
      pool.style.transform = 'translateX(-50%)';
      pool.style.background = 'radial-gradient(ellipse at 50% 100%, ' + col.hex + ' 0%, ' + col.hex + '00 68%)';
      pool.style.opacity = intensity(m.power);
      pool.style.mixBlendMode = 'screen';
      stage.appendChild(pool);
      requestAnimationFrame(function () { pool.style.opacity = intensity(m.power); });

      var fx = document.createElement('div');
      fx.className = 'fixture';
      fx.style.left = x + '%';
      fx.innerHTML =
        '<div class="chip"><img src="' + m.img + '" alt="' + m.code + '"></div>' +
        '<div class="tag">' + m.code + (it.qty > 1 ? ' ×' + it.qty : '') + '</div>';
      stage.appendChild(fx);
    });

    // basket
    basket.innerHTML = '';
    if (!n) {
      basket.innerHTML = '<div style="padding:18px 14px;font-family:var(--mono);font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)">Nothing on the board yet</div>';
    }
    items.forEach(function (it) {
      var m = model(it.code);
      var col = PALETTE[it.colour] || PALETTE.warm;
      var row = document.createElement('div');
      row.className = 'basket-row' + (selected && selected.code === it.code ? ' is-sel' : '');
      row.innerHTML =
        '<img src="' + m.img + '" alt=""><div><div class="n">' + m.code + '</div>' +
        '<div class="m"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:' + col.hex + ';margin-right:6px;vertical-align:middle"></span>' + m.family + ' · ' + col.label + '</div></div>' +
        '<div class="qty"><button data-dec aria-label="Remove one">−</button><span class="v">' + it.qty + '</span><button data-inc aria-label="Add one">+</button><button data-del aria-label="Remove" style="margin-left:4px">×</button></div>';
      row.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        selected = it; render();
      });
      row.querySelector('[data-inc]').addEventListener('click', function (e) { e.stopPropagation(); it.qty = Math.min(999, it.qty + 1); render(); });
      row.querySelector('[data-dec]').addEventListener('click', function () {
        it.qty -= 1;
        if (it.qty < 1) items = items.filter(function (o) { return o !== it; });
        render();
      });
      row.querySelector('[data-del]').addEventListener('click', function (e) {
        e.stopPropagation();
        items = items.filter(function (o) { return o !== it; });
        if (selected === it) selected = null;
        render();
      });
      basket.appendChild(row);
    });

    var total = items.reduce(function (s, i) { return s + i.qty; }, 0);
    counter.textContent = items.length + ' model' + (items.length === 1 ? '' : 's') + ' · ' + total + ' fixture' + (total === 1 ? '' : 's');
    specOut.value = specText();
    save();
  }

  function specText() {
    var lines = ['QNile — project selection'];
    lines.push(new Date().toISOString().slice(0, 10));
    lines.push('');
    if (!items.length) { lines.push('(no fixtures selected)'); }
    items.forEach(function (it) {
      var m = model(it.code);
      var col = PALETTE[it.colour] || PALETTE.warm;
      lines.push(m.code + '  ×' + it.qty + '   ' + m.pn + '   ' + m.family + '   ' + m.spec + '   light: ' + col.label);
    });
    var total = items.reduce(function (s, i) { return s + i.qty; }, 0);
    lines.push('');
    lines.push('Total fixtures: ' + total);
    lines.push('Visual simulation only, not a photometric calculation. Specifications from the QNile product catalogue.');
    return lines.join('\n');
  }

  function save() {
    try { localStorage.setItem('qnile.studio', JSON.stringify(items)); } catch (e) {}
    var hash = encodeState(items);
    history.replaceState(null, '', hash ? '#s=' + hash : location.pathname + location.search);
  }

  function encodeState(list) {
    if (!list.length) return '';
    var s = list.map(function (i) { return i.code + ':' + i.qty + ':' + i.colour; }).join(',');
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeState(h) {
    try {
      var s = atob(h.replace(/-/g, '+').replace(/_/g, '/'));
      return s.split(',').map(function (part) {
        var p = part.split(':');
        return { code: p[0], qty: Math.max(1, parseInt(p[1], 10) || 1), colour: p[2] || 'warm' };
      }).filter(function (i) { return !!model(i.code); });
    } catch (e) { return []; }
  }

  picker.querySelectorAll('button[data-code]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var code = btn.getAttribute('data-code');
      var found = items.filter(function (i) { return i.code === code; })[0];
      if (found) { found.qty += 1; selected = found; } else {
        var entry = { code: code, qty: 1, colour: activeColour };
        items.push(entry); selected = entry;
      }
      render();
      toast(code + ' added');
    });
  });

  swatches.forEach(function (sw) {
    sw.addEventListener('click', function () {
      activeColour = sw.getAttribute('data-colour');
      swatches.forEach(function (s) { s.setAttribute('aria-pressed', s === sw ? 'true' : 'false'); });
      if (selected && items.indexOf(selected) > -1) {
        selected.colour = activeColour;
        render();
      }
      toast('Colour: ' + (PALETTE[activeColour] || PALETTE.warm).label);
    });
  });

  if (copyBtn) copyBtn.addEventListener('click', function () {
    var text = specText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Spec list copied'); }, function () { toast('Copy failed'); });
    } else {
      specOut.select(); document.execCommand('copy'); toast('Spec list copied');
    }
  });

  if (dlBtn) dlBtn.addEventListener('click', function () {
    var blob = new Blob([specText()], { type: 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'qnile-selection.txt';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Selection downloaded');
  });

  if (shareBtn) shareBtn.addEventListener('click', function () {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: 'QNile selection', url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { toast('Link copied'); }, function () { toast('Copy failed'); });
    } else {
      toast('Copy the address bar to share');
    }
  });

  if (mailBtn) mailBtn.addEventListener('click', function () {
    var body = encodeURIComponent(specText());
    location.href = 'mailto:mesalmy@qnile.com?subject=' + encodeURIComponent('QNile selection') + '&body=' + body;
  });

  if (clearBtn) clearBtn.addEventListener('click', function () {
    items = []; selected = null; render(); toast('Board cleared');
  });

  var fromHash = location.hash.indexOf('#s=') === 0 ? decodeState(location.hash.slice(3)) : [];
  if (fromHash.length) {
    items = fromHash;
  } else {
    try {
      var saved = JSON.parse(localStorage.getItem('qnile.studio') || '[]');
      if (Array.isArray(saved)) items = saved.filter(function (i) { return !!model(i.code); });
    } catch (e) {}
  }
  render();
})();
