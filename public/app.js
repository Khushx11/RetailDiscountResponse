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
const coverage = $('coverage-curve');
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

function plotSurface(chart) {
  const {width, height} = chart.getBoundingClientRect();
  if (!width || !height) return null;
  const ratio = devicePixelRatio || 1;
  chart.width = Math.round(width * ratio);
  chart.height = Math.round(height * ratio);
  const ctx = chart.getContext('2d');
  ctx.scale(chart.width / width, chart.height / height);
  return {ctx, width, height};
}

function drawCoverage() {
  const surface = plotSurface(coverage);
  if (!surface) return;
  const {ctx, width, height} = surface;
  const left = 37, right = width - 17, top = 12, bottom = height - 27;
  const x = discount => left + (right - left) * discount / 60;
  const y = share => bottom - (bottom - top) * share;
  ctx.font = '12px system-ui';
  ctx.fillStyle = '#51443f';
  ctx.textAlign = 'right';
  for (const share of [0, .5, 1]) {
    ctx.fillText(Math.round(share * 100) + '%', left - 4, y(share) + 4);
    ctx.strokeStyle = '#d8c7bc';
    ctx.beginPath();
    ctx.moveTo(left, y(share));
    ctx.lineTo(right, y(share));
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  for (let discount = 0; discount <= 60; discount += 10) {
    ctx.fillText(discount + '%', x(discount), bottom + 18);
  }
  for (const [index, row] of support.entries()) {
    const next = support[index + 1];
    if (!next || next.discount - row.discount !== 10) continue;
    ctx.strokeStyle = '#3e6f6a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x(row.discount), y(row.outside));
    ctx.lineTo(x(next.discount), y(row.outside));
    ctx.lineTo(x(next.discount), y(next.outside));
    ctx.stroke();
  }
  const selected = Number($('support-discount').value);
  for (const row of support) {
    ctx.beginPath();
    ctx.fillStyle = row.discount === selected ? '#6e1f2b' : '#3e6f6a';
    ctx.arc(x(row.discount), y(row.outside), row.discount === selected ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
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
  if (row) {
    $('support-gauge').value = row.outside * 100;
    $('support-gauge').setAttribute('aria-valuetext', percent(row.outside) + ' outside threshold');
    $('gauge-value').textContent = percent(row.outside) + ' outside threshold';
  }
  drawCoverage();
}

function draw() {
  if (!replay) return;
  const points = replay.forecast;
  const surface = plotSurface(canvas);
  if (!surface) return;
  const {ctx, width, height} = surface;
  const left = 40, right = width - 16, top = 16, bottom = height - 48;
  const max = Math.max(1, Math.ceil(Math.max(replay.observed_units, ...points.flatMap(point => [point.tweedie, point.monotone]))));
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
  const observedDiscount = replay.observed_discount * 100;
  if (observedDiscount >= 0 && observedDiscount <= 60) {
    const ox = x(observedDiscount), oy = y(replay.observed_units);
    ctx.beginPath();
    ctx.moveTo(ox, oy - 6);
    ctx.lineTo(ox + 6, oy);
    ctx.lineTo(ox, oy + 6);
    ctx.lineTo(ox - 6, oy);
    ctx.closePath();
    ctx.fillStyle = '#211a18';
    ctx.fill();
    ctx.strokeStyle = '#fffaf3';
    ctx.lineWidth = 1.5;
    ctx.stroke();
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
  const difference = point.monotone - point.tweedie;
  const signed = new Intl.NumberFormat('en-AU', {
    signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  setContext('replay-comparison', [
    ['Observed', format.format(replay.observed_units) + ' at ' + format.format(replay.observed_discount * 100) + '% off'],
    ['Tweedie at ' + selected, point.tweedie.toFixed(2) + ' units'],
    ['Monotone at ' + selected, point.monotone.toFixed(2) + ' units'],
    ['Monotone minus Tweedie', signed.format(difference) + ' units']
  ]);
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

function setContext(id, entries) {
  $(id).replaceChildren(...entries.filter(([, value]) => value != null).map(([label, value]) => {
    const group = document.createElement('div');
    group.append(element('dt', label), element('dd', value));
    return group;
  }));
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
  setContext('context', context);
  $('observed-key').hidden = data.observed_discount < 0 || data.observed_discount > .6;
  $('forecast-table').replaceChildren(...data.forecast.map(point => {
    const row = document.createElement('tr');
    const header = element('th', point.discount + '%');
    header.scope = 'row';
    row.append(header, ...series.map(({key}) => element('td', point[key].toFixed(2))));
    return row;
  }));
  renderDiscount();
}

function setMode(label, description = '') {
  document.querySelectorAll('[data-mode]').forEach(item => { item.textContent = label; });
  document.querySelectorAll('[data-mode-description]').forEach(item => { item.textContent = description; });
}

function modelBar(label, result, leader) {
  const block = document.createElement('div');
  block.append(bar(label, result.wape, leader));
  const scores = result.seed_scores ?? [];
  const values = scores.map(score => score.wape);
  const seedDetail = scores.length > 1
    ? 'Seed WAPE ' + percent(Math.min(...values)) + '–' + percent(Math.max(...values)) +
      ' · ' + scores.map(({seed, wape}) => seed + ': ' + percent(wape)).join(' · ')
    : label === 'Last-week sales baseline' ? 'Single baseline evaluation' : 'Seed-level results unavailable';
  const spread = element('p', seedDetail, 'seed-spread');
  block.append(spread);
  return block;
}

function initialise(report) {
  const selected = models.map(([key]) => report.summary.find(row => row.model === key));
  const [leader, , , baseline] = selected;
  $('metrics').replaceChildren(
    metric('Historical test size', format.format(report.rows), 'One row per product, store and forecast week'),
    metric('Tweedie mean WAPE', percent(leader.wape), 'Mean across three seeds'),
    metric('Last-week baseline WAPE', percent(baseline.wape), 'Previous week’s observed sales')
  );
  $('split-test').textContent = format.format(report.rows);
  $('models').replaceChildren(...models.map(([, label], i) => modelBar(label, selected[i], i === 0)));
  support = report.support;
  $('support-bars').replaceChildren(...support.map(row => bar(row.discount + '%', row.outside)));
  $('support-annotation').hidden = !support.some(row => row.discount === 60);
  updateSupport();
  $('loading').hidden = true;
  $('error').hidden = true;
  $('analysis').hidden = false;
  setMode(report.scenarios ? 'Browser checkpoint replay' : 'Historical evaluation', report.scenarios
    ? 'Both retrained seed-zero checkpoints match the published hashes. The calculator runs in this browser for one historical case.'
    : 'Browse the published model results and markdown coverage. The checkpoint replay requires the local archive.');
  const labels = [
    report.aggregate_checked ? 'Aggregate results verified' : 'Aggregate study results',
    report.scenarios ? 'Two checkpoint hashes matched' : 'Recorded results only'
  ];
  $('provenance').replaceChildren(...labels.map(label => element('span', label, 'evidence-chip')));
  loadReplay(report.scenarios);
}

let previous = '';
let loading = false;
async function refreshStudy() {
  if (loading) return;
  loading = true;
  try {
    const response = await fetch('/api/study.json', {cache: 'no-store'});
    if (!response.ok) throw new Error('Study unavailable');
    const body = await response.text();
    if (body !== previous) {
      const report=JSON.parse(body);
      const responseModel=await fetch('/api/refit.json');
      if(!responseModel.ok)throw Error('Forecast engine unavailable');
      const model=await responseModel.json();
      report.scenarios={...model.context,forecast:Array.from({length:61},(_,i)=>forecast(model,i))};
      initialise(report);
      previous = body;
    }
  } catch {
    previous = '';
    setMode('Study unavailable', 'Check the local server and retry.');
    $('provenance').replaceChildren();
    $('loading').hidden = true;
    $('analysis').hidden = true;
    $('error').hidden = false;
  } finally {
    loading = false;
    $('retry').disabled = false;
  }
}

$('support-discount').addEventListener('change', updateSupport);
slider.addEventListener('input', () => renderDiscount(true));
new ResizeObserver(draw).observe(canvas);
new ResizeObserver(drawCoverage).observe(coverage);
$('retry').addEventListener('click', () => {
  $('retry').disabled = true;
  refreshStudy();
});
$('reset-discount').addEventListener('click', () => {
  slider.value = '30';
  renderDiscount(true);
  slider.focus();
});
$('download-grid').addEventListener('click', () => {
  const selected = Number(slider.value);
  const lines = ['discount_percent,tweedie_forecast_units,monotone_forecast_units,selected'];
  for (const {discount, tweedie, monotone} of replay.forecast) {
    lines.push([discount, tweedie, monotone, discount === selected].join(','));
  }
  const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], {type: 'text/csv'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'retail-discount-replay.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  const command = $(button.dataset.copy);
  try {
    await navigator.clipboard.writeText(command.textContent);
    $('copy-status').textContent = 'Command copied.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(command);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $('copy-status').textContent = 'Command selected. Copy it with your keyboard.';
  }
}));

const printDetails = [...document.querySelectorAll('.evaluation, .support-disclosure')];
let closedForPrint = [];
addEventListener('beforeprint', () => {
  closedForPrint = printDetails.filter(item => !item.open);
  closedForPrint.forEach(item => { item.open = true; });
});
addEventListener('afterprint', () => closedForPrint.forEach(item => { item.open = false; }));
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
