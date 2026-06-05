const express = require('express');
const path = require('path');
const app = express();
const PORT = parseInt(process.env.PORT) || 3000;

app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Prime helpers ----------
function sieve(limit) {
  if (limit < 2) return [];
  const arr = new Uint8Array(limit + 1);
  const primes = [];
  for (let i = 2; i <= limit; i++) {
    if (!arr[i]) {
      primes.push(i);
      for (let j = i * i; j <= limit; j += i) arr[j] = 1;
    }
  }
  return primes;
}

function isPrime(n) {
  if (n < 2) return false;
  if (n < 4) return true;
  if (n % 2 === 0) return false;
  for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false;
  return true;
}

function digitSum(n) {
  let s = 0;
  while (n > 0) { s += n % 10; n = Math.floor(n / 10); }
  return s;
}

function metadataFor(primes) {
  return primes.map((p, i) => {
    const gap = i === 0 ? 0 : p - primes[i - 1];
    const next = primes[i + 1];
    return {
      value: p,
      index: i,
      digitSum: digitSum(p),
      gap,
      isTwin: (next && next - p === 2) || gap === 2,
      isSophie: isPrime(2 * p + 1),
      isGaussian: p % 4 === 1,
      mod12: p % 12
    };
  });
}

// ---------- Musical mapping ----------
const INSTRUMENTS = ['synth', 'marimba', 'fmSynth', 'metalSynth'];
const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const DURATIONS = ['16n', '8n', '4n', '2n'];

function noteFor(meta, beatIndex) {
  const noteIndex = meta.mod12;
  // octave from digitSum, clamped 2..5
  const octave = 2 + (meta.digitSum % 4);
  // instrument by category
  let instrument;
  if (meta.isTwin) instrument = 'fmSynth';
  else if (meta.isSophie) instrument = 'metalSynth';
  else if (meta.isGaussian) instrument = 'marimba';
  else instrument = 'synth';
  // velocity from gap (small gap = louder), 0.4..1
  const v = Math.max(0.4, Math.min(1.0, 1.0 - (meta.gap || 0) * 0.04));
  // duration index from digitSum
  const duration = DURATIONS[meta.digitSum % DURATIONS.length];
  const noteName = NOTE_NAMES[noteIndex] + octave;
  return {
    prime: meta.value,
    noteName,
    noteIndex,
    octave,
    instrument,
    velocity: Math.round(v * 100) / 100,
    duration,
    beatIndex
  };
}

// ---------- Presets ----------
const PRESETS = [
  { id: 'mersenne', name: 'Mersenne Sequence', primes: [3, 7, 31, 127], bpm: 90 },
  { id: 'twins',    name: 'Twin Primes',       primes: [3, 5, 11, 13, 17, 19, 29, 31, 41, 43], bpm: 130 },
  { id: 'sophie',   name: 'Sophie Germain',    primes: [2, 3, 5, 11, 23, 29, 41, 53, 83, 89], bpm: 110 },
  { id: 'first20',  name: 'First 20 Primes',   primes: [2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71], bpm: 120 },
  { id: 'palindromic', name: 'Palindromic Primes', primes: [2,3,5,7,11,101,131,151,181,191], bpm: 100 },
  { id: 'fibonacci', name: 'Fibonacci Primes', primes: [2,3,5,13,89,233], bpm: 95 },
  { id: 'gaussian', name: 'Gaussian Primes',   primes: [5,13,17,29,37,41,53,61,73,89,97], bpm: 115 },
  { id: 'centurion', name: 'Century Climb',    primes: sieve(100).filter(p => p > 50), bpm: 140 }
];

// ---------- Routes ----------
app.get('/api/primes', (req, res) => {
  const limit = Math.max(2, Math.min(500, parseInt(req.query.limit) || 100));
  const primes = sieve(limit);
  res.json({ primes, metadata: metadataFor(primes), limit });
});

app.get('/api/prime/:n/properties', (req, res) => {
  const n = parseInt(req.params.n);
  if (!isPrime(n)) return res.status(400).json({ error: 'Not a prime' });
  const meta = metadataFor([n])[0];
  const note = noteFor(meta, 0);
  res.json({ ...meta, ...note });
});

app.get('/api/score', (req, res) => {
  const primes = (req.query.primes || '').split(',').map(s => parseInt(s)).filter(n => isPrime(n));
  const meta = metadataFor(primes);
  const score = meta.map((m, i) => noteFor(m, i));
  res.json({ score, bpm: 120, timeSignature: [4, 4] });
});

app.post('/api/score/export', (req, res) => {
  const { score = [], bpm = 120, title = 'PrimeComposer Score', primes = [] } = req.body || {};
  const byInstr = {};
  score.forEach(n => {
    byInstr[n.instrument] = byInstr[n.instrument] || [];
    byInstr[n.instrument].push({
      note: n.noteName,
      time: n.beatIndex * (60 / bpm) / 2,
      duration: n.duration,
      velocity: n.velocity
    });
  });
  const out = {
    title,
    bpm,
    timeSignature: [4, 4],
    primes,
    exportedAt: new Date().toISOString(),
    tracks: Object.entries(byInstr).map(([instrument, notes]) => ({ instrument, notes }))
  };
  const safe = title.replace(/[^a-z0-9]/gi, '_') || 'score';
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${safe}.json"`);
  res.send(JSON.stringify(out, null, 2));
});

app.get('/api/presets', (req, res) => {
  res.json({ presets: PRESETS.map(p => ({ id: p.id, name: p.name, primes: p.primes, bpm: p.bpm })) });
});

app.get('/api/presets/:id', (req, res) => {
  const preset = PRESETS.find(p => p.id === req.params.id);
  if (!preset) return res.status(404).json({ error: 'Preset not found' });
  const meta = metadataFor(preset.primes);
  const score = meta.map((m, i) => noteFor(m, i));
  res.json({ preset, score, bpm: preset.bpm, timeSignature: [4, 4] });
});

app.listen(PORT, () => {
  console.log(`🎵 PrimeComposer listening on http://localhost:${PORT}`);
});