
import * as pdfjs from './vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
const docOpts = url => ({ url, standardFontDataUrl: 'vendor/standard_fonts/', wasmUrl: 'vendor/wasm/' });
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const load = async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); return r.json(); };
const niceDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
let issues = [];

/* ---------- tabs ---------- */
function route() {
  const [tab, id] = location.hash.slice(1).split('/');
  const issue = tab === 'read' && issues.find(i => i.id === id);
  const view = tab === 'read' ? 'issues' : (['home','issues','meetings','team','apply'].includes(tab) ? tab : 'home');
  document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== view);
  document.querySelectorAll('nav a').forEach(a => a.dataset.tab === view ? a.setAttribute('aria-current','page') : a.removeAttribute('aria-current'));
  if (issue) openReader(issue); else closeReader();
}

/* ---------- content ---------- */
async function thumbnail(issue, target) {
  const task = pdfjs.getDocument(docOpts(issue.file));
  try {
    const page = await (await task.promise).getPage(1);
    const vp = page.getViewport({ scale: 600 / page.getViewport({ scale: 1 }).width });
    const c = el('canvas', { width: vp.width, height: vp.height });
    await page.render({ canvas: c, viewport: vp }).promise;
    target.replaceChildren(el('img', { src: c.toDataURL('image/jpeg', .85), alt: 'Cover of ' + issue.title }));
  } catch { target.textContent = issue.title; }
  finally { task.destroy(); }
}

async function showIssues() {
  try { issues = await load('data/issues.json'); }
  catch { $('#shelf').textContent = 'Issues could not be loaded.'; return; }
  issues.sort((a, b) => b.date.localeCompare(a.date));
  if (!issues.length) { $('#shelf').textContent = 'The first issue is coming soon.'; $('#latestCover').hidden = true; return; }
  for (const i of issues) {
    const cover = el('a', { className: 'cover', href: '#read/' + i.id });
    cover.setAttribute('aria-label', 'Read ' + i.title);
    $('#shelf').append(el('article', { className: 'issue' }, cover, el('h3', { textContent: i.title }), el('p', { textContent: niceDate(i.date) }), el('p', { textContent: i.description || '' })));
    thumbnail(i, cover);
  }
  $('#readLatest').href = $('#latestCover').href = $('#gIssueLink').href = '#read/' + issues[0].id;
  $('#gIssue').textContent = $('#latestTitle').textContent = issues[0].title;
  $('#latestDesc').textContent = issues[0].description || '';
  thumbnail(issues[0], $('#latestCover'));
}

async function showTeam() {
  try {
    const groups = {};
    for (const p of await load('data/team.json')) (groups[p.group] ||= []).push(p);
    for (const [name, people] of Object.entries(groups)) {
      $('#teamList').append(el('h3', { textContent: name }), el('div', { className: 'people' }, ...people.map(p =>
        el('div', { className: 'person' },
          p.photo ? el('img', { className: 'avatar', src: p.photo, alt: p.name }) : el('div', { className: 'avatar', textContent: p.name[0] }),
          el('h3', { textContent: p.name }), el('strong', { textContent: p.role }), el('p', { textContent: p.bio || '' })))));
    }
  } catch { $('#teamList').textContent = 'The team list could not be loaded.'; }
}

async function showRoles() {
  try {
    const cfg = await load('data/config.json');
    for (const r of cfg.roles) {
      const open = /^https:\/\//.test(r.formUrl);
      const b = el('a', { className: 'btn', textContent: open ? 'Apply' : 'Opens soon' });
      if (open) Object.assign(b, { href: r.formUrl, target: '_blank', rel: 'noopener' }); else b.setAttribute('aria-disabled', 'true');
      $('#roles').append(el('div', { className: 'role' }, el('div', {}, el('h3', { textContent: r.title }), el('p', { textContent: r.description })), el('div', {}, b)));
    }
    if (cfg.contactEmail) $('#contact').append('Questions? ', el('a', { href: 'mailto:' + cfg.contactEmail, textContent: cfg.contactEmail }));
  } catch { $('#roles').textContent = 'Applications could not be loaded.'; }
}

async function showEvents() {
  try {
    const { meetings = [], updates = [] } = await load('data/events.json');
    const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
    const day = d => new Date(d + 'T12:00:00');
    const part = (d, o) => day(d).toLocaleDateString('en-US', o);
    const next = meetings.filter(m => m.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    $('#meetingList').replaceChildren(...next.map(m => el('li', { className: 'meeting' },
      el('div', { className: 'date' }, el('span', { textContent: part(m.date, { month: 'short' }) }), el('b', { textContent: part(m.date, { day: 'numeric' }) }), el('span', { textContent: part(m.date, { weekday: 'short' }) })),
      el('div', {}, el('h4', { textContent: m.title }), el('p', { className: 'label', textContent: [m.time, m.location].filter(Boolean).join(' · ') }), el('p', { textContent: m.details || '' })))));
    if (!next.length) $('#meetingList').append(el('li', { textContent: 'New meeting dates coming soon.' }));
    else $('#gMeeting').textContent = part(next[0].date, { month: 'short', day: 'numeric' }) + ' · ' + next[0].title;
    $('#updateList').replaceChildren(...[...updates].sort((a, b) => b.date.localeCompare(a.date)).map(u => el('li', {},
      el('p', { className: 'label', textContent: part(u.date, { month: 'long', day: 'numeric', year: 'numeric' }) }), el('h4', { textContent: u.title }), el('p', { textContent: u.text || '' }))));
  } catch { $('#meetingList').textContent = 'Meetings could not be loaded.'; }
}

/* ---------- flipbook ---------- */
const book = $('#book'), stage = $('#stage');
let pdf, task, current, pageNo = 1, ratio, pw, ph, spread, busy = false, gen = 0, cache = new Map(), opener;

async function openReader(issue) {
  if (current === issue.id) return;
  closeReader();
  const g = ++gen;
  current = issue.id; opener = document.activeElement;
  $('#reader').hidden = false; document.body.style.overflow = 'hidden';
  $('#rTitle').textContent = issue.title; $('#rPdf').href = issue.file;
  $('#rStatus').textContent = 'Loading issue…'; $('#rClose').focus();
  try {
    task = pdfjs.getDocument(docOpts(issue.file));
    const doc = await task.promise;
    const vp = (await doc.getPage(1)).getViewport({ scale: 1 });
    if (g !== gen) return;
    pdf = doc; ratio = vp.width / vp.height; pageNo = 1;
    layout(); await draw(); $('#rStatus').textContent = '';
  } catch { if (g === gen) $('#rStatus').textContent = 'This issue could not be opened. Try “Open PDF”.'; }
}
function closeReader() {
  if (!current) return;
  gen++; task?.destroy(); pdf = task = current = null; cache.clear(); busy = false;
  book.replaceChildren(); book.style.width = book.style.height = '0';
  $('#reader').hidden = true; document.body.style.overflow = ''; $('#rCount').textContent = '';
  opener?.focus();
}
function layout() {
  const W = stage.clientWidth - 24, H = stage.clientHeight - 16;
  spread = W > H && W > 700;
  ph = Math.floor(Math.min(H, W / (spread ? 2 : 1) / ratio)); pw = Math.floor(ph * ratio);
  book.style.width = (spread ? pw * 2 : pw) + 'px'; book.style.height = ph + 'px';
  book.classList.toggle('spread', spread);
  cache.clear();
}
function image(n) {
  if (!pdf || n < 1 || n > pdf.numPages) return Promise.resolve(null);
  if (!cache.has(n)) cache.set(n, (async doc => {
    const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: Math.min(pw / base.width, ph / base.height) * dpr });
    const c = el('canvas', { width: vp.width, height: vp.height });
    await page.render({ canvas: c, viewport: vp }).promise;
    return c.toDataURL('image/jpeg', .92);
  })(pdf));
  return cache.get(n);
}
/* A "view" is [leftPage, rightPage]. The cover sits alone on the right. */
function viewOf(n) {
  if (!spread) return [null, n];
  const left = n % 2 ? n - 1 : n;
  return [left || null, left + 1 <= pdf.numPages ? left + 1 : null];
}
async function box(n, cls, x) {
  const d = el('div', { className: cls });
  const src = n ? await image(n) : null;
  if (src) d.style.backgroundImage = `url(${src})`; else d.style.visibility = 'hidden';
  if (x !== undefined) { d.style.left = x + 'px'; d.style.width = pw + 'px'; }
  return d;
}
async function draw() {
  const [l, r] = viewOf(pageNo);
  const pages = spread ? [await box(l, 'page', 0), await box(r, 'page', pw)] : [await box(r, 'page', 0)];
  book.replaceChildren(...pages);
  const shown = [l, r].filter(Boolean);
  $('#rCount').textContent = `Page ${shown.join('–')} of ${pdf.numPages}`;
  $('#rPrev').disabled = shown[0] <= 1; $('#rNext').disabled = shown.at(-1) >= pdf.numPages;
  [-2,-1,1,2,3].forEach(o => image(shown[0] + o)?.catch(() => {}));
}
async function turn(dir) {
  if (!pdf || busy || $(dir > 0 ? '#rNext' : '#rPrev').disabled) return;
  const g = gen, [l, r] = viewOf(pageNo);
  const target = spread ? (dir > 0 ? (l || 0) + 2 : Math.max(1, (l || 0) - 2)) : pageNo + dir;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pageNo = target; return draw(); }
  busy = true;
  const [nl, nr] = viewOf(target);
  const leaf = el('div', { className: 'leaf' });
  let under, front, back, from = 0, to;
  leaf.style.width = pw + 'px';
  if (spread) {
    if (dir > 0) { under = [await box(l,'page',0), await box(nr,'page',pw)]; front = r; back = nl; leaf.style.left = pw+'px'; leaf.style.transformOrigin = 'left'; to = -180; }
    else { under = [await box(nl,'page',0), await box(r,'page',pw)]; front = l; back = nr; leaf.style.left = '0'; leaf.style.transformOrigin = 'right'; to = 180; }
  } else {
    leaf.style.left = '0'; leaf.style.transformOrigin = 'left';
    if (dir > 0) { under = [await box(nr,'page',0)]; front = r; to = -180; }
    else { under = [await box(r,'page',0)]; front = nr; from = -180; to = 0; }
  }
  const f = await box(front, 'face'), b = await box(back, 'face back');
  if (g !== gen) return;
  leaf.append(f, b); leaf.style.transform = `rotateY(${from}deg)`;
  book.replaceChildren(...under, leaf);
  leaf.getBoundingClientRect();
  leaf.style.transform = `rotateY(${to}deg)`;
  setTimeout(async () => { if (g !== gen) return; pageNo = target; await draw(); busy = false; }, 720);
}

const leave = () => location.hash = 'issues';
$('#rClose').onclick = leave;
$('#rPrev').onclick = () => turn(-1);
$('#rNext').onclick = () => turn(1);
$('#rFull').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('#reader').requestFullscreen?.();
if (!document.fullscreenEnabled) $('#rFull').hidden = true;
addEventListener('keydown', e => {
  if (!current) return;
  if (e.key === 'ArrowRight') turn(1);
  if (e.key === 'ArrowLeft') turn(-1);
  if (e.key === 'Escape') leave();
});
let downX = null;
stage.onpointerdown = e => downX = e.clientX;
stage.onpointerup = e => {
  if (downX === null) return;
  const dx = e.clientX - downX; downX = null;
  if (Math.abs(dx) > 40) return turn(dx < 0 ? 1 : -1);
  const r = book.getBoundingClientRect();
  if (e.clientX >= r.left && e.clientX <= r.right) turn(e.clientX > r.left + r.width / 2 ? 1 : -1);
};
let timer;
addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (pdf) { busy = false; gen++; layout(); draw(); } }, 200); });

addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
route(); showTeam(); showRoles(); showEvents(); await showIssues(); route();
