/* ── site config ─────────────────────────────────────────────
   Everything below is built from CONTRACT_ADDRESS.
   X_URL / TELEGRAM_URL: only official links. Empty string = button hidden. */
const TOKEN_NAME = 'Quantum Pepe';
const TICKER = '$QEPE';
const CHAIN = 'Ethereum Mainnet';          // chain ID 1, Uniswap V4
const CONTRACT_ADDRESS = '0x7259C7a48cF3175b051C0B8806a430FF20F3358d';
const X_URL = 'https://x.com/QUPE_MEME';                          // e.g. 'https://x.com/yourhandle'  (empty = button hidden)
const TELEGRAM_URL = '';                   // e.g. 'https://t.me/yourgroup'    (empty = button hidden)

const BUY_URL      = CONTRACT_ADDRESS ? 'https://app.uniswap.org/swap?chain=ethereum&inputCurrency=ETH&outputCurrency=' + CONTRACT_ADDRESS : '';
const CHART_URL    = CONTRACT_ADDRESS ? 'https://dexscreener.com/ethereum/' + CONTRACT_ADDRESS : '';
const EXPLORER_URL = CONTRACT_ADDRESS ? 'https://etherscan.io/token/' + CONTRACT_ADDRESS : '';
const STATS_API    = CONTRACT_ADDRESS ? 'https://api.dexscreener.com/tokens/v1/ethereum/' + CONTRACT_ADDRESS : '';
const RPC_URL      = 'https://ethereum-rpc.publicnode.com';

const TAPE_A = ['Dead or alive?', TICKER, 'Observe to find out', 'Ethereum', 'Quantum Pepe', TICKER, 'Alive + dead'];
const TAPE_B = ['Meme token \u00b7 not financial advice', 'Verify the CA', TICKER + ' \u00b7 Uniswap V4', 'Do not look in the box', 'Always DYOR'];

/* ── helpers ─────────────────────────────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isStatic = new URLSearchParams(location.search).has('static');
if (isStatic) document.documentElement.classList.add('static');
const calm = reduce || isStatic;

/* ── config -> DOM ───────────────────────────────────────── */
function setLink(a, url, soonText) {
  const lbl = $('.lbl', a);
  if (url) {
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    a.classList.remove('is-soon'); a.removeAttribute('aria-disabled'); a.hidden = false;
  } else if (soonText) {
    a.removeAttribute('href'); a.removeAttribute('target');
    a.classList.add('is-soon'); a.setAttribute('aria-disabled', 'true'); a.hidden = false;
    if (lbl) lbl.textContent = soonText;
  } else a.hidden = true;
}
function applyConfig() {
  const hasCA = !!CONTRACT_ADDRESS;
  $$('[data-token]').forEach((e) => (e.textContent = TOKEN_NAME));
  $$('[data-ticker]').forEach((e) => (e.textContent = TICKER));
  $$('[data-ca]').forEach((e) => (e.textContent = hasCA ? CONTRACT_ADDRESS : 'Coming soon'));
  $$('[data-ca-tag]').forEach((e) => { e.textContent = hasCA ? 'CA' : 'TBA'; e.classList.toggle('ok', hasCA); });
  $$('[data-copy]').forEach((b) => (b.disabled = !hasCA));
  $$('[data-buy]').forEach((a) => setLink(a, BUY_URL, 'Launching soon'));
  $$('[data-chart]').forEach((a) => setLink(a, CHART_URL, 'Launching soon'));
  $$('[data-explorer]').forEach((a) => setLink(a, EXPLORER_URL, ''));
  $$('[data-x]').forEach((a) => setLink(a, X_URL, ''));
  $$('[data-tg]').forEach((a) => setLink(a, TELEGRAM_URL, ''));
  const se = $('#socEmpty'); if (se) se.hidden = !!(X_URL || TELEGRAM_URL);
  $$('.is-soon').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));
}

/* ── copy CA ─────────────────────────────────────────────── */
let toastTimer;
function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
}
function copyCA(btn) {
  if (!CONTRACT_ADDRESS) return;
  const done = () => {
    const label = $('.copy-label', btn);
    if (label) label.textContent = 'Copied!';
    toast('Contract address copied');
    setTimeout(() => { if (label) label.textContent = 'Copy'; }, 1800);
  };
  const fallback = () => {
    const t = document.createElement('textarea');
    t.value = CONTRACT_ADDRESS; t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
    t.remove();
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(CONTRACT_ADDRESS).then(done, fallback);
  else fallback();
}

/* ── ticker tapes ────────────────────────────────────────── */
function buildTape(el, items) {
  const html = items.map((t) => '<span class="tape-item">' + t + '</span><svg class="tape-dot" aria-hidden="true"><use href="#i-dot"/></svg>').join('');
  el.innerHTML = '<div class="tape-track">' + html + html + html + html + '</div>';
}

/* ── live stats (Dexscreener, Ethereum, Uniswap V4 pair first) ─ */
const fmtUsd = (n) => {
  if (n == null || isNaN(n)) return '\u2014';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(0);
};
const fmtPrice = (n) => {
  n = Number(n);
  if (!n || isNaN(n)) return '\u2014';
  if (n >= 1) return '$' + n.toFixed(2);
  if (n >= 0.01) return '$' + n.toFixed(4);
  const zeros = Math.floor(-Math.log10(n)); // leading zeros after the decimal point
  const digits = n.toFixed(Math.min(zeros + 4, 18)).replace(/^0\.0*/, '').slice(0, 4);
  return zeros > 3 ? '$0.0(' + zeros + ')' + digits : '$' + n.toFixed(zeros + 4);
};
const STATS_REFRESH_MS = 30000;
let statsBusy = false;
function markUpdated() {
  const el = $('#stUpdated'); if (!el) return;
  el.textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
async function loadStats() {
  if (!STATS_API || statsBusy) return;
  statsBusy = true;
  try {
    const r = await fetch(STATS_API + '?t=' + Date.now(), { cache: 'no-store' });
    let pairs = await r.json();
    if (!Array.isArray(pairs) || !pairs.length) { $('#stState').textContent = 'Waiting for first pool'; return; }
    const eth = pairs.filter((p) => p.chainId === 'ethereum');
    if (eth.length) pairs = eth;
    const v4 = pairs.filter((p) => p.dexId === 'uniswap' && /v4/i.test((p.labels || []).join(' ')));
    if (v4.length) pairs = v4;
    pairs.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0));
    const p = pairs[0];
    $('#stPrice').textContent = fmtPrice(p.priceUsd);
    $('#stMcap').textContent = fmtUsd(p.marketCap ?? p.fdv);
    $('#stLiq').textContent = fmtUsd(p.liquidity?.usd);
    $('#stVol').textContent = fmtUsd(p.volume?.h24);
    $$('[data-live]').forEach((e) => e.classList.add('live'));
    const s = $('#stState'); s.textContent = 'Live'; s.classList.add('live');
    markUpdated();
  } catch (e) { /* keep last good numbers */ }
  finally { statsBusy = false; }
}
function startStatsRefresh() {
  if (!STATS_API) { $('#stState').textContent = 'Live after launch'; return; }
  loadStats();
  setInterval(() => { if (!document.hidden) loadStats(); }, STATS_REFRESH_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadStats(); });
}

/* ── total supply, read from the contract (falls back to the verified value in the HTML) ─ */
async function loadSupply() {
  if (!CONTRACT_ADDRESS) return;
  try {
    const call = (data) => fetch(RPC_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: CONTRACT_ADDRESS, data }, 'latest'] }) }).then((r) => r.json());
    const [s, d] = await Promise.all([call('0x18160ddd'), call('0x313ce567')]);
    const dec = Number(BigInt(d.result));
    const whole = BigInt(s.result) / 10n ** BigInt(dec);
    $('#supply').textContent = whole.toLocaleString('en-US');
  } catch (e) { /* keep static value */ }
}

/* ── quantum state: superposition <-> observed ───────────── */
const termLines = [
  ['<span class="p">$</span> qepe --observe', 0],
  ['<span class="c">&gt;</span> loading frog ........ <span class="p">ok</span>', 1],
  ['<span class="c">&gt;</span> pixels: 324 (18 x 18)', 1],
  ['<span class="c">&gt;</span> eyes: <span class="a">open</span> | <span class="a">??</span>', 1],
  ['<span class="c">&gt;</span> state: <span class="v">|alive&#10217;</span> + <span class="v">|dead&#10217;</span>', 1],
  ['<span class="c">&gt;</span> observer detected: <span class="a">you</span>', 1],
  ['<span class="c">&gt;</span> collapsing wave function ...', 1],
  ['<span class="c">&gt;</span> result: <span class="a">unresolved</span> <span class="caret"></span>', 2],
];
let observing = false, resultLine = null;
function renderTerm(n) {
  const body = $('#termBody'); if (!body) return;
  body.innerHTML = termLines.slice(0, n).map((l) => l[0]).join('\n');
  resultLine = $('.a', body.lastElementChild ? body : body);
}
function setState(cls, txt) {
  const ch = $('#chamber'); if (!ch) return;
  ch.classList.remove('is-super', 'is-alive', 'is-dead'); ch.classList.add(cls);
  $('#stateTxt').textContent = txt;
}
function observe() {
  if (observing) return;
  observing = true;
  const alive = Math.random() < 0.5;
  const ch = $('#chamber');
  ch.classList.remove('flash'); void ch.offsetWidth; ch.classList.add('flash');
  setState(alive ? 'is-alive' : 'is-dead', alive ? 'COLLAPSED: ALIVE' : 'COLLAPSED: DEAD');
  const body = $('#termBody');
  if (body) {
    const head = termLines.slice(0, 7).map((l) => l[0]).join('\n');
    body.innerHTML = head + '\n<span class="c">&gt;</span> result: ' + (alive ? '<span class="p">ALIVE</span>' : '<span class="r">DEAD</span>') +
      '\n<span class="c">&gt;</span> measurement ruined the experiment. <span class="a">as expected.</span> <span class="caret"></span>';
  }
  toast(alive ? 'You observed him. He is alive.' : 'You observed him. He is dead.');
  setTimeout(() => {
    setState('is-super', 'STATE: SUPERPOSITION');
    renderTerm(termLines.length);
    observing = false;
  }, 3200);
}
function typeTerm() {
  const body = $('#termBody'); if (!body) return;
  if (calm) { renderTerm(termLines.length); return; }
  let i = 0;
  const tick = () => { renderTerm(++i); if (i < termLines.length) setTimeout(tick, 520); };
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); tick(); } }, { threshold: 0.3 });
  io.observe($('#term'));
}

/* ── reveal on scroll ────────────────────────────────────── */
function reveal() {
  const els = $$('.reveal');
  if (calm || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: 0.12 });
  els.forEach((e) => io.observe(e));
}

/* ── mobile nav ──────────────────────────────────────────── */
function nav() {
  const b = $('#navBtn'), m = $('#navMenu');
  b.addEventListener('click', () => { const o = m.classList.toggle('open'); b.setAttribute('aria-expanded', o); });
  $$('a', m).forEach((a) => a.addEventListener('click', () => { m.classList.remove('open'); b.setAttribute('aria-expanded', false); }));
}

/* ── glass spotlight + scroll progress ───────────────────── */
function fx() {
  if (calm) return;
  document.addEventListener('pointermove', (e) => {
    const g = e.target.closest && e.target.closest('.glass');
    if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    g.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
  const bar = $('#progress');
  const upd = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; };
  addEventListener('scroll', upd, { passive: true }); upd();
}

/* ── glass spotlight + scroll progress ───────────────────── */
function fx() {
  if (calm) return;
  document.addEventListener('pointermove', (e) => {
    const g = e.target.closest && e.target.closest('.glass');
    if (!g) return;
    const r = g.getBoundingClientRect();
    g.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    g.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
  const bar = $('#progress');
  const upd = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')'; };
  addEventListener('scroll', upd, { passive: true }); upd();
}

document.addEventListener('DOMContentLoaded', () => {
  applyConfig();
  buildTape($('#tapeA'), TAPE_A); buildTape($('#tapeB'), TAPE_B);
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copyCA(b)));
  $$('[data-observe]').forEach((b) => b.addEventListener('click', observe));
  $('#year').textContent = new Date().getFullYear();
  nav(); reveal(); fx(); typeTerm(); startStatsRefresh(); loadSupply();
});
