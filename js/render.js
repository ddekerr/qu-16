// Читає data/*.json і будує меню та картки. Тексти правляться тільки в data/.
(async function () {
  const content = document.getElementById('content');
  const nav = document.getElementById('nav');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const load = async name => {
    const res = await fetch(`data/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`data/${name}.json: ${res.status}`);
    return res.json();
  };

  let sources;
  const pages = s => [...s.matchAll(/([RU])(\d+)(?:-(\d+))?/g)].flatMap(([, d, a, b]) =>
    Array.from({ length: (b || a) - a + 1 }, (_, i) => [d, Number(a) + i]));
  // На сторінці показуємо лише номери з Reference Guide (R); U лишаються в даних.
  const link = p => {
    const src = sources.R;
    return `<a class="ref" href="${esc(src.url)}#page=${p + src.pageOffset}" target="_blank" rel="noopener" title="${esc(src.name)}">с. ${p}</a>`;
  };
  const sheets = text => [...new Set(pages(text).filter(([d]) => d === 'R').map(([, p]) => p))]
    .sort((a, b) => a - b).map(link).join(' ');
  const inline = /\s*\(((?:[RU]\d+(?:,\s*)?)+)(\s+і моя порада)?\)/g;
  // **жирний**; посилання всередині тексту переносяться в підпис картки
  let termTips = [];
  const reEsc = s => s.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&');
  let seen = new Set(); // терміни, вже підкреслені в поточній картці
  const md = (s, withTips = true) => {
    let text = esc(s);
    if (withTips && termTips.length) {
      // (?!-\p{L}): не підказувати частину складеного слова, як «Mute-групи»
      const pattern = new RegExp(
        '(^|[^\\p{L}\\p{N}_])(' + termTips.map(x => reEsc(x.t)).join('|') + ')(?!-\\p{L})(?=$|[^\\p{L}\\p{N}_])',
        'giu'
      );
      text = text.replace(pattern, (match, prefix, term) => {
        const item = termTips.find(x => x.t.toLocaleLowerCase() === term.toLocaleLowerCase());
        if (!item || seen.has(item.t)) return match;
        seen.add(item.t);
        const tip = esc([item.what, item.why].filter(Boolean).join(' '));
        return prefix + '<span class="term-tip" tabindex="0" role="button" aria-expanded="false" data-tip="' + tip + '">' + term + '</span>';
      });
    }
    return text
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(inline, (_, list, own) => (own ? ' <span class="own">+ моя порада</span>' : ''));
  };

  // Картинки з посібника: згорнуті, вантажаться лише після відкриття
  const figures = figs => !figs?.length ? '' :
    `<details class="figs"><summary>Картинки з посібника (${figs.length})</summary>` + figs.map(f =>
      `<figure><a href="${esc(f.src)}" target="_blank" rel="noopener"><img src="${esc(f.src)}" width="${f.w}" height="${f.h}" loading="lazy" alt="${esc(f.cap)}"></a>` +
      `<figcaption>${esc(f.cap)} · Reference Guide, с. ${f.page}</figcaption></figure>`).join('') + '</details>';

  const tags = { how: 'Інструкція', info: 'Довідка', err: 'Помилка' };
  // стала адреса картки: розділ + назва (для посилань «урок ↔ картка»)
  const cardId = (section, title) => `c-${section}-` + title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

  const card = (e, section) => {
    seen = new Set(e.k === 'term' ? [e.t] : []);
    let body;
    if (e.k === 'term') body = `<p>${md(e.what, false)}</p><p class="why"><b>Навіщо:</b> ${md(e.why, false)}</p>`;
    else {
      const list = e.k === 'how' ? 'ol' : 'ul';
      body = `<${list}>${(e.steps || e.items).map(x => `<li>${md(x)}</li>`).join('')}</${list}>`;
    }
    if (e.why && e.k !== 'term') body += `<p class="why"><b>Навіщо:</b> ${md(e.why)}</p>`;
    if (e.when) body += `<p class="when"><b>Коли використовувати:</b> ${md(e.when)}</p>`;
    if (e.note) body += `<p class="note">${md(e.note)}</p>`;
    body += figures(e.figs);
    const inText = (e.steps || e.items || []).join(' ').match(inline) || [];
    return `<article class="card ${e.k}" id="${esc(cardId(section, e.t))}" data-kw="${esc(e.kw)}"><div class="tag">${esc(tags[e.k] || e.cat)}</div>` +
      `<h3>${esc(e.t)}</h3>${body}<div class="refs"><span>Сторінки:</span> ${sheets([e.refs, ...inText].join(' '))}</div></article>`;
  };

  // Одна спільна підказка на всю сторінку: fixed, тому не розширює макет і не виходить за екран
  function setupTips() {
    const box = document.createElement('div');
    box.id = 'tipbox';
    box.setAttribute('role', 'tooltip');
    box.hidden = true;
    document.body.appendChild(box);
    const main = document.querySelector('main');
    let current = null, pinned = false;
    const hide = () => {
      if (!current) return;
      current.setAttribute('aria-expanded', 'false');
      current.removeAttribute('aria-describedby');
      current = null;
      pinned = false;
      box.hidden = true;
    };
    const show = el => {
      if (current !== el) hide();
      current = el;
      el.setAttribute('aria-expanded', 'true');
      el.setAttribute('aria-describedby', 'tipbox');
      box.textContent = el.dataset.tip;
      box.hidden = false;
      const gap = 8, r = el.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const left = Math.max(gap, Math.min(r.left + r.width / 2 - box.offsetWidth / 2, width - box.offsetWidth - gap));
      const above = r.top - box.offsetHeight - gap;
      box.style.left = left + 'px';
      box.style.top = (above >= gap ? above : r.bottom + gap) + 'px';
    };
    const termOf = e => e.target.closest?.('.term-tip');
    document.addEventListener('click', e => {
      const el = termOf(e);
      if (!el) return hide();
      if (current === el && pinned) return hide();
      show(el);
      pinned = true;
    });
    main.addEventListener('pointerover', e => {
      const el = termOf(e);
      if (el && e.pointerType === 'mouse' && !pinned) show(el);
    });
    main.addEventListener('pointerout', e => {
      if (termOf(e) && e.pointerType === 'mouse' && !pinned) hide();
    });
    main.addEventListener('focusin', e => {
      const el = termOf(e);
      if (el && el.matches(':focus-visible')) show(el);
    });
    main.addEventListener('focusout', hide);
    document.addEventListener('keydown', e => {
      const el = termOf(e);
      if (e.key === 'Escape') hide();
      else if (el && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        el.click();
      }
    });
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('resize', hide);
    document.getElementById('q').addEventListener('input', hide);
  }

  try {
    const meta = await load('meta');
    sources = meta.sources;
    const sections = await Promise.all(meta.sections.map(load));
    const glossary = sections.find(s => s.id === 'glossary');
    termTips = (glossary?.entries || []).filter(e => e.t && e.what)
      .sort((a, b) => b.t.length - a.t.length);
    let html = '', menu = '';
    for (const s of sections) {
      menu += `<a href="#${s.id}" data-s="${s.id}">${esc(s.title)}<span class="cnt">${s.entries.length}</span></a>`;
      let cat;
      html += `<section id="${s.id}"><h2>${esc(s.title)}</h2><p class="intro">${esc(s.intro)}</p>`;
      for (const e of s.entries) {
        if (e.cat && e.cat !== cat) { cat = e.cat; html += `<h4 class="cat">${esc(cat)}</h4>`; }
        html += card(e, s.id);
      }
      html += '</section>';
    }
    menu += '<a href="#index" data-s="index">Покажчик сторінок</a>';
    html += '<section id="index"><h2>Покажчик сторінок</h2><p class="intro">Розділи інструкції, що стосуються Qu-16.</p>';
    for (const group of meta.index.filter(g => g.source === 'R')) {
      const rows = group.items.map(([title, p]) => `<li class="row">${link(p)} <span>${esc(title)}</span></li>`).join('');
      html += `<article class="card idx" data-kw="покажчик зміст розділ сторінка"><h3>Reference Guide</h3><ul class="index">${rows}</ul></article>`;
    }
    nav.innerHTML = menu;
    content.innerHTML = html + '</section>';
    setupTips();
    window.initApp();
    window.qu = { esc, md, figures, sheets, cardId, load, newScope: () => { seen = new Set(); } };
    await window.initLearn(); // він же прокручує до адреси з #
  } catch (err) {
    content.innerHTML = `<p class="load-error">Не вдалося завантажити дані (${esc(err.message)}). Якщо відкрили файл з диска, запустіть локальний сервер: <code>python3 -m http.server</code>.</p>`;
  }
})();
