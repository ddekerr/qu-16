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
  // **жирний**; посилання всередині тексту, як (R22, R44), переносяться в підпис картки
  let termTips = [];
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\  const md = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(inline, (_, list, own) => (own ? ' <span class="own">+ моя порада</span>' : ''));');
  const md = (s, withTips = true) => {
    let text = esc(s);
    if (withTips && termTips.length) {
      const pattern = new RegExp(
        `(^|[^\\p{L}\\p{N}_])(${termTips.map(x => reEsc(x.t)).join('|')})(?=$|[^\\p{L}\\p{N}_])`,
        'giu'
      );
      text = text.replace(pattern, (match, prefix, term) => {
        const item = termTips.find(x => x.t.toLocaleLowerCase() === term.toLocaleLowerCase());
        if (!item) return match;
        const tip = esc([item.what, item.why].filter(Boolean).join(' '));
        return `${prefix}<span class="term-tip" tabindex="0" role="button" aria-haspopup="true" aria-expanded="false" aria-label="${tip}" data-tip="${tip}">${term}</span>`;
      });
    }
    return text
      .replace(/\\*\\*(.+?)\\*\\*/g, '<b>$1</b>')
      .replace(inline, (_, list, own) => (own ? ' <span class="own">+ моя порада</span>' : ''));
  };

  const tags = { how: 'Інструкція', info: 'Довідка', err: 'Помилка' };
  const card = e => {
    let body;
    if (e.k === 'term') body = `<p>${md(e.what, false)}</p><p class="why"><b>Навіщо:</b> ${md(e.why, false)}</p>`;
    else {
      const list = e.k === 'how' ? 'ol' : 'ul';
      body = `<${list}>${(e.steps || e.items).map(x => `<li>${md(x)}</li>`).join('')}</${list}>`;
    }
    if (e.why && e.k !== 'term') body += `<p class="why"><b>Навіщо:</b> ${md(e.why)}</p>`;
    if (e.when) body += `<p class="when"><b>Коли використовувати:</b> ${md(e.when)}</p>`;
    if (e.note) body += `<p class="note">${md(e.note)}</p>`;
    const inText = (e.steps || e.items || []).join(' ').match(inline) || [];
    return `<article class="card ${e.k}" data-kw="${esc(e.kw)}"><div class="tag">${esc(tags[e.k] || e.cat)}</div>` +
      `<h3>${esc(e.t)}</h3>${body}<div class="refs"><span>Сторінки:</span> ${sheets([e.refs, ...inText].join(' '))}</div></article>`;
  };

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
        html += card(e);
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
    const closeTips = except => content.querySelectorAll('.term-tip.is-open').forEach(el => {
      if (el !== except) {
        el.classList.remove('is-open');
        el.setAttribute('aria-expanded', 'false');
      }
    });
    content.addEventListener('click', e => {
      const tip = e.target.closest('.term-tip');
      if (!tip) return;
      const isOpen = tip.classList.contains('is-open');
      closeTips(tip);
      tip.classList.toggle('is-open', !isOpen);
      tip.setAttribute('aria-expanded', String(!isOpen));
      e.stopPropagation();
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.term-tip')) closeTips(null);
    });
    content.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeTips(null);
        if (e.target.closest('.term-tip')) e.target.blur();
      }
    });
    window.initApp();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch (err) {
    content.innerHTML = `<p class="load-error">Не вдалося завантажити дані (${esc(err.message)}). Якщо відкрили файл з диска, запустіть локальний сервер: <code>python3 -m http.server</code>.</p>`;
  }
})();
