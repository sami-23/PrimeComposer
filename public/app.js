// ---------- State ----------
const state = {
  primes: [],
  metadata: [],
  score: [],
  bpm: 120,
  limit: 100,
  playing: false,
  sieveTimer: null,
  sievePaused: false,
  enabledInstruments: { synth:true, marimba:true, fmSynth:true, metalSynth:true },
  octRange: [2,5],
  speed: 1,
  hlTwins: false,
  showGaps: false,
};

const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
// 36 slots: C2..B5, displayed top->bottom as B5..C2
const PIANO_NOTES = [];
for (let oct = 5; oct >= 2; oct--) for (let n = 11; n >= 0; n--) PIANO_NOTES.push(NOTE_NAMES[n]+oct);

// ---------- Tone.js Instruments ----------
// MetalSynth is monophonic and cannot be used inside PolySynth in Tone.js 14.
// We use individual instances and manage polyphony manually.
let instruments = null;

async function initAudio() {
  if (instruments) return;
  await Tone.start();
  instruments = {
    synth: new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: .02, decay: .2, sustain: .3, release: .5 }
    }).toDestination(),

    marimba: new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: .005, decay: .4, sustain: .05, release: .4 }
    }).toDestination(),

    fmSynth: new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2,
      modulationIndex: 8
    }).toDestination(),

    // MetalSynth cannot be wrapped in PolySynth — use a plain MetalSynth directly.
    metalSynth: new Tone.MetalSynth({
      envelope: { attack: .01, decay: .3, release: .2 },
      harmonicity: 4.5,
      modulationIndex: 16,
      resonance: 3000,
      octaves: 1
    }).toDestination(),
  };

  // Set volume on all instruments
  Object.values(instruments).forEach(i => { i.volume.value = -10; });
}

function playNote(n, when) {
  if (!instruments) return;
  if (!state.enabledInstruments[n.instrument]) return;
  if (n.octave < state.octRange[0] || n.octave > state.octRange[1]) return;
  const dur = n.duration;
  try {
    const instr = instruments[n.instrument];
    if (n.instrument === 'metalSynth') {
      // MetalSynth is monophonic: triggerAttackRelease(duration, time, velocity)
      if (when !== undefined) {
        instr.triggerAttackRelease(dur, when, n.velocity);
      } else {
        instr.triggerAttackRelease(dur, undefined, n.velocity);
      }
    } else {
      // PolySynth: triggerAttackRelease(note, duration, time, velocity)
      if (when !== undefined) {
        instr.triggerAttackRelease(n.noteName, dur, when, n.velocity);
      } else {
        instr.triggerAttackRelease(n.noteName, dur, undefined, n.velocity);
      }
    }
  } catch(e) { console.warn('playNote error:', e); }
}

// ---------- API ----------
async function api(path, opts) {
  const res = await fetch(path, opts);
  return res.json();
}

// ---------- Sieve animation ----------
function buildSieveGrid(limit) {
  const grid = document.getElementById('sieve');
  grid.innerHTML = '';
  for (let i = 2; i <= limit; i++) {
    const c = document.createElement('div');
    c.className = 'cell unchecked';
    c.dataset.n = i;
    c.title = i;
    c.textContent = i <= 50 ? i : '';
    c.addEventListener('click', () => onCellClick(i));
    grid.appendChild(c);
  }
}

function getCell(n) { return document.querySelector(`.cell[data-n="${n}"]`); }

async function animateSieve(limit) {
  if (state.sieveTimer) { clearTimeout(state.sieveTimer); state.sieveTimer = null; }
  const composite = new Set();
  let foundCount = 0;
  const updateCount = () => { document.getElementById('primeCount').textContent = foundCount; };
  const steps = [];
  for (let i = 2; i <= limit; i++) {
    if (composite.has(i)) continue;
    steps.push({ type: 'prime', n: i });
    for (let j = i * i; j <= limit; j += i) {
      if (!composite.has(j)) { composite.add(j); steps.push({ type: 'comp', n: j, from: i }); }
    }
  }
  let idx = 0;
  return new Promise(resolve => {
    function tick() {
      if (state.sievePaused) { state.sieveTimer = setTimeout(tick, 200); return; }
      if (idx >= steps.length) { resolve(); return; }
      const step = steps[idx++];
      const cell = getCell(step.n);
      if (!cell) { tick(); return; }
      cell.classList.add('current');
      setTimeout(() => cell.classList.remove('current'), 220);
      if (step.type === 'prime') {
        cell.classList.remove('unchecked', 'composite');
        cell.classList.add('prime');
        foundCount++; updateCount();
      } else {
        cell.classList.remove('unchecked', 'prime');
        cell.classList.add('composite');
      }
      state.sieveTimer = setTimeout(tick, 50);
    }
    tick();
  });
}

function onCellClick(n) {
  const idx = state.primes.indexOf(n);
  if (idx < 0) return;
  const note = state.score[idx];
  if (!note) return;
  initAudio().then(() => playNote(note));
  document.querySelectorAll('.note-block').forEach(b => b.style.outline = '');
  const b = document.querySelector(`.note-block[data-i="${idx}"]`);
  if (b) {
    b.style.outline = '2px solid #fff';
    b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
}

// ---------- Piano roll ----------
function buildAxis() {
  const ax = document.getElementById('pianoAxis');
  ax.innerHTML = '';
  PIANO_NOTES.forEach(n => {
    const d = document.createElement('div');
    d.className = 'axis-label' + (n.includes('#') ? ' sharp' : '');
    d.textContent = n;
    ax.appendChild(d);
  });
}

function renderPianoRoll() {
  const roll = document.getElementById('pianoRoll');
  roll.innerHTML = '';
  roll.style.gridAutoColumns = '22px';
  if (state.score.length === 0) return;

  state.score.forEach((n, i) => {
    const row = PIANO_NOTES.indexOf(n.noteName) + 1; // 1-indexed
    if (row < 1) return;
    const b = document.createElement('div');
    b.className = 'note-block ' + n.instrument;
    b.dataset.i = i;
    b.style.gridRow = row;
    b.style.gridColumn = (i + 1);
    b.style.opacity = String(0.4 + n.velocity * 0.6);
    const widthMap = { '16n': 0.4, '8n': 0.7, '4n': 1.0, '2n': 1.4 };
    b.style.transform = `scaleX(${widthMap[n.duration] || 1})`;
    b.addEventListener('mouseenter', e => showTooltip(e, n));
    b.addEventListener('mousemove', e => moveTooltip(e));
    b.addEventListener('mouseleave', hideTooltip);
    b.addEventListener('click', () => { initAudio().then(() => playNote(n)); });
    if (state.showGaps && state.metadata[i] && state.metadata[i].gap > 0) {
      const g = document.createElement('div');
      g.className = 'gap-badge';
      g.textContent = '+' + state.metadata[i].gap;
      b.appendChild(g);
    }
    roll.appendChild(b);
  });

  // playhead
  const ph = document.createElement('div');
  ph.className = 'playhead';
  ph.id = 'playhead';
  ph.style.left = '-10px';
  roll.appendChild(ph);

  if (state.hlTwins) drawTwins(roll);
  updateSummary();
}

function drawTwins(roll) {
  state.metadata.forEach((m, i) => {
    if (i > 0 && m.gap === 2) {
      const bracket = document.createElement('div');
      bracket.className = 'twin-bracket';
      bracket.style.gridRow = '36';
      bracket.style.gridColumn = `${i} / span 2`;
      roll.appendChild(bracket);
    }
  });
}

function showTooltip(e, n) {
  const t = document.getElementById('tooltip');
  t.innerHTML = `<b>Prime:</b> ${n.prime} &nbsp; <b>Note:</b> ${n.noteName}<br><b>Instr:</b> ${n.instrument} &nbsp; <b>Vel:</b> ${n.velocity} &nbsp; <b>Dur:</b> ${n.duration}`;
  t.style.display = 'block';
  moveTooltip(e);
}
function moveTooltip(e) {
  const t = document.getElementById('tooltip');
  t.style.left = (e.clientX + 14) + 'px';
  t.style.top = (e.clientY + 14) + 'px';
}
function hideTooltip() { document.getElementById('tooltip').style.display = 'none'; }

// ---------- Playback ----------
let playbackTimer = null;
let playbackIndex = 0;

function stepPlayback() {
  if (!state.playing) return;
  if (playbackIndex >= state.score.length) { stopPlayback(); return; }
  const n = state.score[playbackIndex];
  playNote(n);
  // move playhead
  const ph = document.getElementById('playhead');
  if (ph) ph.style.left = ((playbackIndex + 0.5) * 23 - 1) + 'px';
  const roll = document.getElementById('pianoRoll');
  if (roll) roll.scrollLeft = Math.max(0, (playbackIndex - 8) * 23);
  playbackIndex++;
  const interval = (60000 / state.bpm) / 2 / state.speed;
  playbackTimer = setTimeout(stepPlayback, interval);
}

async function startPlayback() {
  await initAudio();
  if (state.playing) return;
  if (state.score.length === 0) return;
  state.playing = true;
  if (playbackIndex >= state.score.length) playbackIndex = 0;
  stepPlayback();
}
function pausePlayback() {
  state.playing = false;
  if (playbackTimer) { clearTimeout(playbackTimer); playbackTimer = null; }
}
function stopPlayback() {
  state.playing = false;
  if (playbackTimer) { clearTimeout(playbackTimer); playbackTimer = null; }
  playbackIndex = 0;
  const ph = document.getElementById('playhead');
  if (ph) ph.style.left = '-10px';
}

// ---------- Generate / load ----------
async function generate() {
  const limit = Math.max(2, Math.min(500, parseInt(document.getElementById('limit').value) || 100));
  state.limit = limit;
  buildSieveGrid(limit);
  document.getElementById('primeCount').textContent = '0';
  const data = await api('/api/primes?limit=' + limit);
  state.primes = data.primes;
  state.metadata = data.metadata;
  // build score via API
  const sc = await api('/api/score?primes=' + state.primes.join(','));
  state.score = sc.score;
  state.bpm = parseInt(document.getElementById('bpm').value) || 120;
  Tone.Transport.bpm.value = state.bpm;
  renderPianoRoll();
  animateSieve(limit);
}

async function loadPreset(id) {
  if (!id) return;
  const data = await api('/api/presets/' + id);
  state.primes = data.preset.primes;
  state.score = data.score;
  state.bpm = data.bpm;
  document.getElementById('bpm').value = data.bpm;
  document.getElementById('bpmRead').textContent = data.bpm;
  // get metadata for these primes; use a limit large enough to cover all of them
  const maxP = Math.max(...state.primes, 100);
  const md = await api('/api/primes?limit=' + Math.min(500, maxP));
  state.metadata = md.metadata.filter(m => state.primes.includes(m.value));
  // rebuild sieve view
  state.limit = Math.min(500, maxP);
  buildSieveGrid(state.limit);
  state.primes.forEach(p => { const c = getCell(p); if (c) c.classList.add('prime'); });
  document.getElementById('primeCount').textContent = state.primes.length;
  renderPianoRoll();
}

function updateSummary() {
  if (!state.score || state.score.length === 0) {
    document.getElementById('summary').textContent = '—';
    return;
  }
  const instrs = new Set(state.score.map(n => n.instrument));
  const dur = ((state.score.length * (60 / state.bpm) / 2) / state.speed).toFixed(1);
  document.getElementById('summary').textContent =
    `${state.score.length} primes · ${instrs.size} instruments · ~${dur}s`;
}

// ---------- Instrument chips ----------
function buildInstrumentChips() {
  const c = document.getElementById('instrFilters');
  c.innerHTML = '';
  ['synth', 'marimba', 'fmSynth', 'metalSynth'].forEach(k => {
    const chip = document.createElement('div');
    chip.className = `instr-chip ${k} on`;
    chip.textContent = k;
    chip.addEventListener('click', () => {
      state.enabledInstruments[k] = !state.enabledInstruments[k];
      chip.classList.toggle('on', state.enabledInstruments[k]);
      chip.classList.toggle('off', !state.enabledInstruments[k]);
    });
    c.appendChild(chip);
  });
}

// ---------- Export / share / reset ----------
async function exportScore() {
  const title = document.getElementById('title').value || 'PrimeComposer Score';
  const res = await fetch('/api/score/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ score: state.score, bpm: state.bpm, title, primes: state.primes })
  });
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (title.replace(/[^a-z0-9]/gi, '_') || 'score') + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function copyShareLink() {
  const enc = btoa(state.primes.join(','));
  const url = location.origin + location.pathname + '#primes=' + enc;
  navigator.clipboard.writeText(url).then(() => {
    const btn = document.getElementById('share');
    const old = btn.innerHTML;
    btn.innerHTML = '<i class="bi bi-check"></i> Copied!';
    setTimeout(() => btn.innerHTML = old, 1500);
  });
}

function resetAll() {
  stopPlayback();
  state.primes = [];
  state.metadata = [];
  state.score = [];
  document.getElementById('sieve').innerHTML = '';
  document.getElementById('pianoRoll').innerHTML = '';
  document.getElementById('primeCount').textContent = '0';
  document.getElementById('summary').textContent = '—';
}

// ---------- Hash load ----------
async function loadFromHash() {
  if (!location.hash.startsWith('#primes=')) return;
  try {
    const enc = location.hash.slice(8);
    const primes = atob(enc).split(',').map(n => parseInt(n)).filter(Boolean);
    if (!primes.length) return;
    state.primes = primes;
    const sc = await api('/api/score?primes=' + primes.join(','));
    state.score = sc.score;
    const maxP = Math.max(...primes);
    state.limit = Math.min(500, Math.max(maxP, 50));
    buildSieveGrid(state.limit);
    primes.forEach(p => { const c = getCell(p); if (c) c.classList.add('prime'); });
    document.getElementById('primeCount').textContent = primes.length;
    const md = await api('/api/primes?limit=' + state.limit);
    state.metadata = md.metadata.filter(m => primes.includes(m.value));
    renderPianoRoll();
  } catch(e) { console.warn('hash load failed', e); }
}

// ---------- Wire UI ----------
window.addEventListener('DOMContentLoaded', async () => {
  buildAxis();
  buildInstrumentChips();

  document.getElementById('bpm').addEventListener('input', e => {
    state.bpm = parseInt(e.target.value);
    document.getElementById('bpmRead').textContent = state.bpm;
    Tone.Transport.bpm.value = state.bpm;
    updateSummary();
  });
  document.getElementById('generate').addEventListener('click', generate);
  document.getElementById('play').addEventListener('click', startPlayback);
  document.getElementById('pause').addEventListener('click', pausePlayback);
  document.getElementById('stop').addEventListener('click', stopPlayback);
  document.getElementById('pauseSieve').addEventListener('click', e => {
    state.sievePaused = !state.sievePaused;
    e.currentTarget.innerHTML = state.sievePaused
      ? '<i class="bi bi-play"></i> Resume Sieve'
      : '<i class="bi bi-pause"></i> Pause Sieve';
  });
  document.getElementById('theme').addEventListener('click', () => {
    document.body.classList.toggle('light');
    document.documentElement.setAttribute('data-bs-theme',
      document.body.classList.contains('light') ? 'light' : 'dark');
  });
  document.getElementById('export').addEventListener('click', exportScore);
  document.getElementById('share').addEventListener('click', copyShareLink);
  document.getElementById('reset').addEventListener('click', resetAll);

  document.getElementById('octMin').addEventListener('input', e => {
    state.octRange[0] = parseInt(e.target.value);
    document.getElementById('octMinR').textContent = state.octRange[0];
  });
  document.getElementById('octMax').addEventListener('input', e => {
    state.octRange[1] = parseInt(e.target.value);
    document.getElementById('octMaxR').textContent = state.octRange[1];
  });
  document.querySelectorAll('input[name="spd"]').forEach(r => {
    r.addEventListener('change', e => { state.speed = parseFloat(e.target.value); updateSummary(); });
  });
  document.getElementById('hlTwins').addEventListener('change', e => {
    state.hlTwins = e.target.checked; renderPianoRoll();
  });
  document.getElementById('showGaps').addEventListener('change', e => {
    state.showGaps = e.target.checked; renderPianoRoll();
  });

  // Load presets into selector
  const presets = await api('/api/presets');
  const sel = document.getElementById('preset');
  presets.presets.forEach(p => {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.name;
    sel.appendChild(o);
  });
  sel.addEventListener('change', e => loadPreset(e.target.value));

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); state.playing ? pausePlayback() : startPlayback(); }
    else if (e.key === 'r' || e.key === 'R') resetAll();
    else if (e.key === 'g' || e.key === 'G') generate();
  });

  if (location.hash) await loadFromHash();
  else await generate();
});