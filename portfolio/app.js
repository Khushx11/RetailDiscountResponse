const $ = id => document.getElementById(id);
const percent = value => (value * 100).toFixed(2) + '%';
const format = new Intl.NumberFormat('en-AU');
const models = [
  ['LightGBM Tweedie', 'LightGBM Tweedie'],
  ['MLP Poisson', 'Poisson MLP'],
  ['Piecewise monotone', 'Monotone piecewise network'],
  ['Naive last week', 'Last-week sales baseline']
];
const series = [
  {key: 'tweedie', label: 'LightGBM Tweedie', color: '#6e1f2b', dash: []},
  {key: 'monotone', label: 'Monotone piecewise network', color: '#3e6f6a', dash: [6, 4]}
];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const slider = $('discount');
const canvas = $('curve');
let support = [];
let replay = null;
let marker = 30;
let animation = 0;

function element(tag, value, className) {
  const item = document.createElement(tag);
  item.textContent = value;
  if (className) item.className = className;
  return item;
}

function metric(label, value, detail) {
  const card = element('div', '', 'metric');
  card.append(element('span', label, 'label'), element('strong', value));
  if (detail) card.append(element('span', detail, 'context-note'));
  return card;
}

function bar(label, value, leader = false) {
  const row = element('div', '', leader ? 'bar leader' : 'bar');
  const track = element('div', '', 'track');
  track.setAttribute('aria-hidden', 'true');
  const fill = element('span', '', 'fill');
  fill.style.width = Math.min(value * 100, 100) + '%';
  track.append(fill);
  row.append(element('span', label), track, element('strong', percent(value)));
  return row;
}

function updateSupport() {
  const discount = Number($('support-discount').value);
  const row = support.find(item => item.discount === discount);
  $('support-value').textContent = row ? percent(row.outside) : '';
  $('support-caption').textContent = row
    ? 'of test contexts outside the validation threshold'
    : 'No support result for this discount.';
  $('support-scale').hidden = !row;
  $('support-detail').textContent = row
    ? discount + '% off · ' + percent(row.outside) + ' of test contexts outside the threshold'
    : 'No support result for this discount.';
  if (row) $('support-gauge').value = row.outside * 100;
}

function draw() {
  if (!replay) return;
  const points = replay.forecast;
  const {width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / width, canvas.height / height);
  const left = 40, right = width - 16, top = 16, bottom = height - 48;
  const max = Math.max(1, Math.ceil(Math.max(...points.flatMap(point => [point.tweedie, point.monotone]))));
  const x = i => left + (right - left) * i / 60;
  const y = v => bottom - (bottom - top) * v / max;
  ctx.font = '13px system-ui';
  ctx.fillStyle = '#51443f';
  for (const value of [0, max / 2, max]) {
    ctx.textAlign = 'right';
    ctx.fillText(String(value), left - 8, y(value) + 4);
    ctx.strokeStyle = '#cbb9ae';
    ctx.beginPath();
    ctx.moveTo(left, y(value));
    ctx.lineTo(right, y(value));
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  ctx.fillText('Forecast units', left + 5, 12);
  ctx.textAlign = 'center';
  for (const level of [0, 15, 30, 45, 60]) ctx.fillText(level + '%', x(level), bottom + 19);
  ctx.fillText('Supplied markdown', (left + right) / 2, height - 5);
  ctx.strokeStyle = '#817069';
  ctx.beginPath();
  ctx.moveTo(x(marker), top);
  ctx.lineTo(x(marker), bottom);
  ctx.stroke();
  const before = Math.floor(marker);
  const after = Math.ceil(marker);
  for (const {key, color, dash} of series) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash(dash);
    ctx.beginPath();
    points.forEach((point, i) => i ? ctx.lineTo(x(i), y(point[key])) : ctx.moveTo(x(i), y(point[key])));
    ctx.stroke();
    ctx.setLineDash([]);
    const value = points[before][key] + (points[after][key] - points[before][key]) * (marker - before);
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(x(marker), y(value), 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderDiscount(animate = false) {
  const index = Number(slider.value);
  const point = replay.forecast[index];
  const selected = index + '%';
  slider.setAttribute('aria-valuetext', selected + ' off');
  $('level').textContent = selected;
  $('predictions').replaceChildren(...series.map(({key, label, dash}) =>
    metric(label, point[key].toFixed(2), 'Forecast units · ' + (dash.length ? 'Dashed curve' : 'Solid curve'))));
  $('replay-announcement').textContent = selected + ' off. ' +
    series.map(({key, label}) => label + ' ' + point[key].toFixed(2) + ' units.').join(' ');
  $('forecast-table').querySelector('[aria-current]')?.removeAttribute('aria-current');
  $('forecast-table').rows[index].setAttribute('aria-current', 'true');

  cancelAnimationFrame(animation);
  const from = marker;
  if (!animate || reducedMotion.matches || from === index) {
    marker = index;
    draw();
    return;
  }
  const start = performance.now();
  const step = now => {
    const progress = Math.min(1, (now - start) / 135);
    marker = from + (index - from) * progress;
    draw();
    if (progress < 1) animation = requestAnimationFrame(step);
  };
  animation = requestAnimationFrame(step);
}

function loadReplay(data) {
  cancelAnimationFrame(animation);
  replay = data;
  $('unavailable').hidden = Boolean(replay);
  $('replay').hidden = !replay;
  if (!replay) return;
  const context = [
    ['Forecast week', data.forecast_date],
    ['Observed units', format.format(data.observed_units)],
    ['Recorded discount', percent(data.observed_discount)],
    ['Store', data.store],
    ['Product', data.product]
  ];
  $('context').replaceChildren(...context.filter(([, value]) => value != null).map(([label, value]) => {
    const group = document.createElement('div');
    group.append(element('dt', label), element('dd', value));
    return group;
  }));
  $('curve-summary').textContent = 'Forecast units across 61 supplied markdowns. Solid line for LightGBM Tweedie, dashed line for the monotone piecewise network.';
  $('forecast-table').replaceChildren(...data.forecast.map(point => {
    const row = document.createElement('tr');
    const header = element('th', point.discount + '%');
    header.scope = 'row';
    row.append(header, ...series.map(({key}) => element('td', point[key].toFixed(2))));
    return row;
  }));
  renderDiscount();
}

function setMode(label) {
  document.querySelectorAll('[data-mode]').forEach(item => { item.textContent = label; });
}

function initialise(report) {
  const selected = models.map(([key]) => report.summary.find(row => row.model === key));
  const [leader, , , baseline] = selected;
  $('strip-rows').textContent = format.format(report.rows);
  $('strip-wape').textContent = percent(leader.wape);
  $('metrics').replaceChildren(
    metric('Historical test size', format.format(report.rows), 'Product–store–week rows'),
    metric('Tweedie mean WAPE', percent(leader.wape), 'Mean across three seeds'),
    metric('Last-week baseline WAPE', percent(baseline.wape), 'Previous week’s observed sales')
  );
  $('models').replaceChildren(...models.map(([, label], i) => bar(label, selected[i].wape, i === 0)));
  support = report.support;
  $('support-bars').replaceChildren(...support.map(row => bar(row.discount + '%', row.outside)));
  $('support-annotation').hidden = !support.some(row => row.discount === 60);
  updateSupport();
  $('loading').hidden = true;
  $('error').hidden = true;
  $('analysis').hidden = false;
  setMode(report.scenarios ? 'Local checkpoint replay' : 'Historical evaluation');
  loadReplay(report.scenarios);
}

let previous = '';
let loading = false;
async function refreshStudy() {
  if (loading) return;
  loading = true;
  try {
    const response = await fetch('/api/study', {cache: 'no-store'});
    if (!response.ok) throw new Error('Study unavailable');
    const body = await response.text();
    if (body !== previous) {
      initialise(JSON.parse(body));
      previous = body;
    }
  } catch {
    previous = '';
    setMode('Study unavailable');
    $('loading').hidden = true;
    $('analysis').hidden = true;
    $('error').hidden = false;
  } finally {
    loading = false;
  }
}

$('support-discount').addEventListener('change', updateSupport);
slider.addEventListener('input', () => renderDiscount(true));
new ResizeObserver(draw).observe(canvas);
const image = $('lookbook-image');
image.addEventListener('error', () => { image.hidden = true; });
if (image.complete && !image.naturalWidth) image.hidden = true;

const menu = document.querySelector('.mobile-menu');
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  menu.open = false;
  const target = document.querySelector(link.hash);
  target.tabIndex = -1;
  target.focus({preventScroll: true});
}));
menu.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
const updateScroll = () => $('masthead').classList.toggle('scrolled', scrollY > 0);
addEventListener('scroll', updateScroll, {passive: true});
updateScroll();
const entrances = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add(entry.target.id === 'models' ? 'animate-bars' : 'enter');
    entrances.unobserve(entry.target);
  }
}, {threshold: .12});
document.querySelectorAll('.editorial, #models').forEach(section => entrances.observe(section));
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshStudy(); });
setInterval(() => { if (!document.hidden) refreshStudy(); }, 10000);
refreshStudy();
