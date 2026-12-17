// Hidden homepage mock. Fictional users, local simulation only, no network calls.
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat('en-US');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

const MODELS = ['Gemini 4 Carbon', 'Claude Opus 5.5', 'Gemini 4 Hydrogen', 'Claude Sonnet 5'];
const started = Date.now();
const USERS = [
  { username: 'ada', model: 0, total: 18_420_000, recent: 412_000, lastAt: started },
  { username: 'grace', model: 1, total: 15_180_000, recent: 356_000, lastAt: started - 2_000 },
  { username: 'linus', model: 0, total: 11_940_000, recent: 288_000, lastAt: started - 5_000 },
  { username: 'margaret', model: 2, total: 9_760_000, recent: 194_000, lastAt: started - 8_000 },
  { username: 'ken', model: 3, total: 7_240_000, recent: 121_000, lastAt: started - 11_000 },
  { username: 'barbara', model: 0, total: 4_910_000, recent: 88_000, lastAt: started - 15_000 },
  { username: 'alan', model: 1, total: 3_305_000, recent: 54_000, lastAt: started - 24_000 },
];
let messages = 1_284;
const feed = [
  { username: 'ada', tokens: 8_420, model: 0, at: Date.now() - 4_000 },
  { username: 'grace', tokens: 5_210, model: 1, at: Date.now() - 9_000 },
  { username: 'linus', tokens: 12_800, model: 0, at: Date.now() - 16_000 },
].map(event => ({ ...event, model: MODELS[event.model] }));

const $ = id => document.getElementById(id);

function clock(at) {
  return new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function ago(at) {
  const seconds = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (seconds < 5) return 'now';
  return seconds < 60 ? `${seconds}s ago` : `${Math.round(seconds / 60)}m ago`;
}

function setStat(id, value, unit) {
  const node = $(id);
  node.title = `${exact.format(Math.round(value))} ${unit}`;
  node.textContent = compact.format(value);
  if (!reduceMotion.matches) {
    node.classList.remove('is-bump');
    void node.offsetWidth;
    node.classList.add('is-bump');
  }
}

let firstRender = true;

function render() {
  const active = USERS.length;
  const recent = USERS.reduce((sum, user) => sum + user.recent, 0);
  setStat('mock-active', active, 'active bridges');
  setStat('mock-recent', recent, 'tokens in the window');
  setStat('mock-rate', recent / 15, 'tokens per minute');
  setStat('mock-messages', messages, 'messages in the window');
  $('mock-updated').textContent = 'Seen now';

  const container = $('mock-users');
  container.replaceChildren();
  const sorted = USERS.slice().sort((a, b) => b.recent - a.recent);
  sorted.forEach(user => {
    const row = document.createElement('div');
    row.className = 'live-user';
    const ident = document.createElement('div');
    ident.className = 'live-user__ident';
    const name = document.createElement('b');
    name.textContent = user.username;
    const model = document.createElement('span');
    model.className = 'live-model';
    model.textContent = MODELS[user.model];
    ident.append(name, model);
    const figures = document.createElement('div');
    figures.className = 'live-user__figures';
    const live = document.createElement('b');
    live.textContent = `+${compact.format(user.recent)}`;
    const total = document.createElement('span');
    total.textContent = `${compact.format(user.total)} total`;
    figures.append(live, total);
    row.append(ident, figures);
    container.append(row);
  });

  const feedContainer = $('mock-feed');
  feedContainer.replaceChildren();
  feed.slice(0, 12).forEach((event, index) => {
    const item = document.createElement('div');
    item.className = `live-event${!firstRender && index === 0 ? ' is-new' : ''}`;
    const main = document.createElement('span');
    const who = document.createElement('b');
    who.textContent = event.username;
    main.append(who, document.createTextNode(` +${compact.format(event.tokens)} · ${event.model}`));
    const when = document.createElement('span');
    when.className = 'live-event__time';
    when.textContent = clock(event.at);
    item.append(main, when);
    feedContainer.append(item);
  });
  firstRender = false;
}

function tick() {
  const user = USERS[Math.floor(Math.random() * USERS.length)];
  const tokens = Math.round(900 + Math.random() * 14_000);
  user.recent += tokens;
  user.total += tokens;
  user.lastAt = Date.now();
  user.model = Math.random() < 0.75 ? user.model : Math.floor(Math.random() * MODELS.length);
  messages += 1 + Math.floor(Math.random() * 3);
  feed.unshift({ username: user.username, tokens, model: MODELS[user.model], at: Date.now() });
  feed.length = Math.min(feed.length, 24);
  render();
}

// Commit updoots: fictional GitHub-style contribution graph with a hover crosshair.
const DAY = 86_400_000;
const today = new Date();
today.setHours(0, 0, 0, 0);
const graphStart = new Date(today.getTime());
graphStart.setDate(graphStart.getDate() - (53 * 7 - 1));
graphStart.setDate(graphStart.getDate() - graphStart.getDay());
let seed = 19;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const commitDays = [];
for (let t = graphStart.getTime(); t <= today.getTime(); t += DAY) {
  const date = new Date(t);
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const roll = rand();
  let count = 0;
  if (roll > (weekend ? 0.4 : 0.16)) {
    if (roll < 0.5) count = 1 + Math.floor(rand() * 2);
    else if (roll < 0.76) count = 3 + Math.floor(rand() * 3);
    else if (roll < 0.93) count = 6 + Math.floor(rand() * 3);
    else count = 9 + Math.floor(rand() * 6);
    if (weekend) count = Math.max(1, Math.round(count * 0.6));
  }
  commitDays.push({ date, count });
}

function levelFor(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 8) return 3;
  return 4;
}

function dayLabel(date) {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

const contribGrid = $('mock-contrib');
const contribMonths = $('mock-contrib-months');
const contribWrap = $('mock-contrib-wrap');
const contribTip = $('mock-contrib-tip');
const dootsEl = $('mock-doots');
const dootLatest = $('mock-doot-latest');
const contribTotal = $('mock-contrib-total');
const dootPop = $('mock-doot-pop');
let totalDoots = commitDays.reduce((sum, day) => sum + day.count, 0);
const contribCells = [];
let lastMonth = -1;

commitDays.forEach((day, index) => {
  const cell = document.createElement('span');
  cell.className = 'contrib-cell';
  cell.dataset.index = String(index);
  cell.dataset.level = String(levelFor(day.count));
  cell.style.setProperty('--col', String(Math.floor(index / 7)));
  cell.setAttribute('aria-hidden', 'true');
  contribGrid.append(cell);
  contribCells.push(cell);

  const month = day.date.getMonth();
  if (month !== lastMonth) {
    if (day.date.getDate() <= 7) {
      const label = document.createElement('span');
      label.className = 'contrib-month';
      label.textContent = day.date.toLocaleString('en-US', { month: 'short' });
      label.style.gridColumn = String(Math.floor(index / 7) + 1);
      contribMonths.append(label);
    }
    lastMonth = month;
  }
});

const columnCount = Math.ceil(commitDays.length / 7);
contribMonths.style.gridTemplateColumns = `repeat(${columnCount}, minmax(0, 1fr))`;
contribGrid.style.gridAutoColumns = `minmax(0, 1fr)`;

function renderDoots() {
  const todayCount = commitDays[commitDays.length - 1].count;
  dootsEl.textContent = `${exact.format(todayCount)} ${todayCount === 1 ? 'updoot' : 'updoots'} today`;
  contribTotal.textContent = `${exact.format(totalDoots)} ${totalDoots === 1 ? 'updoot' : 'updoots'} in the last year`;
}

let focusedCell = null;

function showTip(cell) {
  const day = commitDays[Number(cell.dataset.index)];
  const noun = day.count === 1 ? 'commit' : 'commits';
  const doot = day.count === 1 ? 'updoot' : 'updoots';
  contribTip.textContent = `${dayLabel(day.date)} · ${exact.format(day.count)} ${noun} · +${exact.format(day.count)} ${doot}`;
  contribTip.hidden = false;
  const wrapRect = contribWrap.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  const x = Math.min(Math.max(cellRect.left - wrapRect.left + cellRect.width / 2, 100), Math.max(wrapRect.width - 100, 100));
  const below = cellRect.top - wrapRect.top < 42;
  contribTip.classList.toggle('is-below', below);
  contribTip.style.left = `${x}px`;
  contribTip.style.top = `${below ? cellRect.bottom - wrapRect.top + 8 : cellRect.top - wrapRect.top - 8}px`;
}

function crossCell(cell) {
  if (!cell || cell === focusedCell) return;
  focusedCell = cell;
  const index = Number(cell.dataset.index);
  const col = Math.floor(index / 7);
  const row = index % 7;
  contribCells.forEach((node, i) => {
    node.classList.toggle('is-cross', i !== index && (Math.floor(i / 7) === col || i % 7 === row));
    node.classList.toggle('is-focus', i === index);
  });
  showTip(cell);
}

function clearCross() {
  for (const cell of contribCells) cell.classList.remove('is-cross', 'is-focus');
  focusedCell = null;
  contribTip.hidden = true;
}

contribGrid.addEventListener('pointerover', event => {
  const cell = event.target.closest('.contrib-cell');
  if (cell) crossCell(cell);
});
contribGrid.addEventListener('pointerleave', clearCross);

function commitTick() {
  const back = Math.random() < 0.7 ? 0 : 1 + Math.floor(Math.random() * 13);
  const index = Math.max(0, commitDays.length - 1 - back);
  const day = commitDays[index];
  const cell = contribCells[index];
  day.count += 1;
  totalDoots += 1;
  cell.dataset.level = String(levelFor(day.count));
  cell.classList.remove('is-bumped');
  void cell.offsetWidth;
  cell.classList.add('is-bumped');
  dootPop.textContent = '+1';
  dootPop.classList.remove('is-pop');
  void dootPop.offsetWidth;
  dootPop.classList.add('is-pop');
  clearTimeout(dootPop._timer);
  dootPop._timer = setTimeout(() => {
    dootPop.classList.remove('is-pop');
    dootPop.textContent = '';
  }, 700);
  if (!reduceMotion.matches) {
    const colors = ['var(--ph-purple)', 'var(--ph-yellow)', 'var(--ph-pink)', 'var(--ph-teal)'];
    for (let s = 0; s < 4; s += 1) {
      const spark = document.createElement('span');
      spark.className = 'contrib-spark';
      spark.style.background = colors[s % colors.length];
      const angle = (Math.PI * 2 * s) / 4 + Math.random() * 0.6;
      const dist = 10 + Math.random() * 8;
      spark.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      spark.style.setProperty('--dy', `${Math.sin(angle) * dist - 8}px`);
      cell.append(spark);
      setTimeout(() => spark.remove(), 520);
    }
  }
  if (focusedCell === cell) showTip(cell);
  renderDoots();
  const who = USERS[Math.floor(Math.random() * USERS.length)].username;
  dootLatest.textContent = `Latest updoot: ${who} pushed a commit · +1 updoot`;
}

renderDoots();
dootLatest.textContent = `Latest updoot: ${USERS[0].username} pushed a commit · +1 updoot`;

for (const button of document.querySelectorAll('[data-mock-copy]')) {
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(button.dataset.mockCopy); } catch {}
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = 'Copy command'; }, 1500);
  });
}

render();
if (!reduceMotion.matches) {
  setInterval(tick, 1100);
  setInterval(commitTick, 1400);
}
