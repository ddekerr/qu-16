// Режим «Навчання з нуля»: читає data/lessons/ і показує курс поряд із довідником.
// Адреси: #learn — список модулів, #learn/0.2 — урок. Будь-яка інша адреса — довідник.
window.initLearn = async function () {
  const { esc, md, newScope, figures, sheets, cardId, load } = window.qu;
  const $ = s => document.querySelector(s);
  const KEY = 'qu16-progress';

  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { /* прогрес необов’язковий */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { /* приватний режим */ } };

  const view = $('#learn'), lnav = $('#lnav');
  let modules, lessons = {};
  try {
    modules = (await load('lessons/index')).modules;
    for (const m of modules.filter(m => m.file)) Object.assign(lessons, (await load('lessons/' + m.file)).lessons);
  } catch (err) {
    view.innerHTML = `<p class="load-error">Не вдалося завантажити уроки (${esc(err.message)}).</p>`;
    modules = [];
  }
  const all = modules.flatMap(m => m.lessons);
  const ready = all.filter(l => lessons[l.id]);
  const title = id => all.find(l => l.id === id)?.title || '';

  // зворотні посилання: картка довідника → урок
  for (const l of ready) {
    for (const c of lessons[l.id].cards || []) {
      const refs = document.getElementById(cardId(c.s, c.t))?.querySelector('.refs');
      if (!refs) { console.warn('Немає картки для уроку', l.id, c.s, c.t); continue; }
      refs.insertAdjacentHTML('beforeend', `<a class="to-lesson" href="#learn/${l.id}">Урок ${l.id}</a>`);
    }
  }

  const list = (tag, items) => `<${tag}>${items.map(x => `<li>${md(x)}</li>`).join('')}</${tag}>`;
  const block = (h, html) => html ? `<section-block><h3>${h}</h3>${html}</section-block>` : '';
  const paras = p => p.map(x => `<p>${md(x)}</p>`).join('');

  const flow = f => !f ? '' :
    `<figure class="flow"><figcaption>${esc(f.cap)}</figcaption><ol>` +
    f.steps.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('') +
    `</ol><p class="flow-head">Відгалуження</p><ul>` +
    f.branches.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('') + '</ul></figure>';

  function lessonHtml(id) {
    const x = lessons[id], m = modules.find(m => m.lessons.some(l => l.id === id));
    newScope();
    const i = ready.findIndex(l => l.id === id), prev = ready[i - 1], next = ready[i + 1];
    const cards = (x.cards || []).map(c => `<li><a href="#${encodeURIComponent(cardId(c.s, c.t))}">${esc(c.t)}</a></li>`).join('');
    const task = x.practice;
    return `<p class="crumbs"><a href="#learn">Навчання</a> · Модуль ${m.n}. ${esc(m.title)}</p>` +
      `<h2 tabindex="-1">${id} ${esc(title(id))}</h2>` +
      `<p class="goal"><b>Мета:</b> ${md(x.goal)}</p>` +
      block('Навіщо це вам', paras([x.situation])) +
      block('Як це працює', (x.explain || []).map(e => (e.h ? `<h4>${esc(e.h)}</h4>` : '') + paras(e.p)).join('') + flow(x.flow)) +
      block('Слова цього уроку', x.terms && `<dl>${x.terms.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${md(d)}</dd>`).join('')}</dl>`) +
      block('Кроки на Qu-16', x.steps && list('ol', x.steps)) +
      (x.after ? `<div class="note">${list('ul', x.after)}</div>` : '') +
      figures(x.figs) +
      block('Практика', task && `<div class="task"><h4>Є пульт</h4>${list('ol', task.console)}</div>` +
        `<div class="task"><h4>Пульта поруч немає</h4>${list('ol', task.paper)}` +
        `<details><summary>Перевірити себе</summary><p>${md(task.answer)}</p></details></div>`) +
      block('Типові помилки', x.mistakes && list('ul', x.mistakes)) +
      block('Контрольні запитання', x.quiz && x.quiz.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${md(a)}</p></details>`).join('')) +
      block('Тепер ви вмієте', paras([x.summary])) +
      block('Картки довідника', cards && `<ul>${cards}</ul>`) +
      `<div class="refs"><span>Сторінки:</span> ${sheets([x.refs, JSON.stringify(x).match(/\([RU]\d[^)]*\)/g)?.join(' ') || ''].join(' '))}</div>` +
      `<div class="lesson-end"><button id="done" aria-pressed="${done.has(id)}">${done.has(id) ? '✓ Урок пройдено' : 'Позначити пройденим'}</button>` +
      `<div class="pager">${prev ? `<a href="#learn/${prev.id}">← ${prev.id} ${esc(prev.title)}</a>` : '<span></span>'}` +
      `${next ? `<a href="#learn/${next.id}">${next.id} ${esc(next.title)} →</a>` : '<a href="#learn">До списку уроків →</a>'}</div></div>`;
  }

  const progress = () => {
    const n = ready.filter(l => done.has(l.id)).length;
    return `<p class="progress"><progress max="${ready.length || 1}" value="${n}" aria-label="Прогрес"></progress> Пройдено ${n} з ${ready.length} готових уроків</p>`;
  };

  function homeHtml() {
    const next = ready.find(l => !done.has(l.id));
    return `<h2 tabindex="-1">Навчання з нуля</h2><p class="intro">Курс для тих, хто ніколи не працював із мікшером. Проходьте уроки по порядку.</p>` +
      progress() +
      (next ? `<p><a class="start" href="#learn/${next.id}">${done.size ? 'Продовжити' : 'Почати'}: ${next.id} ${esc(next.title)}</a></p>` : '') +
      modules.map(m => {
        const items = m.lessons.map(l => lessons[l.id]
          ? `<li><a href="#learn/${l.id}">${l.id} ${esc(l.title)}</a>${done.has(l.id) ? '<span class="ok" title="пройдено">✓</span>' : ''}</li>`
          : `<li class="soon">${l.id} ${esc(l.title)}</li>`).join('');
        return `<article class="card module"><div class="tag">Модуль ${m.n}${m.file ? '' : ' · готується'}</div><h3>${esc(m.title)}</h3><p class="intro">${esc(m.result)}</p><ul>${items}</ul></article>`;
      }).join('');
  }

  function navHtml(cur) {
    return `<a href="#learn" class="${cur ? '' : 'on'}">Усі модулі</a>` + modules.filter(m => m.file).map(m =>
      `<div class="nav-head">${m.n}. ${esc(m.title)}</div>` + m.lessons.filter(l => lessons[l.id]).map(l =>
        `<a href="#learn/${l.id}" class="${l.id === cur ? 'on' : ''}"><span>${l.id} ${esc(l.title)}</span><span class="cnt">${done.has(l.id) ? '✓' : ''}</span></a>`).join('')).join('');
  }

  // висота шапки різна в двох режимах, тому оновлюємо її перед прокручуванням
  const head = $('header');
  const setHead = () => document.documentElement.style.setProperty('--head', head.offsetHeight + 'px');
  let refScroll = 0, learning = false;
  function route() {
    const hash = decodeURIComponent(location.hash.slice(1));
    const m = hash.match(/^learn(?:\/(.+))?$/);
    if (m && !learning) refScroll = window.scrollY;
    const was = learning;
    learning = !!m;
    document.body.classList.toggle('learning', learning);
    document.body.classList.remove('open');
    $('#mode-ref').setAttribute('aria-current', learning ? 'false' : 'page');
    $('#mode-learn').setAttribute('aria-current', learning ? 'page' : 'false');
    view.hidden = lnav.hidden = !learning;
    setHead();
    if (learning) {
      const id = m[1] && lessons[m[1]] ? m[1] : '';
      view.innerHTML = id ? lessonHtml(id) : homeHtml();
      lnav.innerHTML = navHtml(id);
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (was) view.querySelector('h2')?.focus({ preventScroll: true });
      return;
    }
    const target = hash && document.getElementById(hash);
    if (target) {
      // картка могла бути схована пошуком
      if (target.closest('.hide')) { $('#q').value = ''; $('#q').dispatchEvent(new Event('input')); }
      target.scrollIntoView({ behavior: 'instant' });
    } else if (was) window.scrollTo({ top: refScroll, behavior: 'instant' });
  }

  view.addEventListener('click', e => {
    const b = e.target.closest('#done');
    if (!b) return;
    const id = decodeURIComponent(location.hash).split('/')[1];
    done.has(id) ? done.delete(id) : done.add(id);
    save();
    b.setAttribute('aria-pressed', done.has(id));
    b.textContent = done.has(id) ? '✓ Урок пройдено' : 'Позначити пройденим';
    lnav.innerHTML = navHtml(id);
  });
  // пошук працює по довіднику, тому з уроку переходимо туди
  const toRef = () => { if (learning && $('#q').value) location.hash = 'ref'; };
  $('#q').addEventListener('input', toRef);
  document.querySelectorAll('.chips button').forEach(b => b.addEventListener('click', toRef));

  new ResizeObserver(setHead).observe(head);
  window.addEventListener('hashchange', route);
  route();
};
