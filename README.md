# 🎼 PrimeComposer

> *Where mathematics becomes music — watch primes sieve themselves into existence, then hear them sing.*

---

## Description

PrimeComposer is a piano-roll style web app that transforms prime numbers into real-time generative music. Each prime is mapped to a unique note, octave, and instrument timbre based on its mathematical properties — digit sum, prime gap, twin-prime status, and more. Watch the Sieve of Eratosthenes animate live while a melody assembles itself, then export your prime sequence as a downloadable MIDI-like JSON score.

---

## ✨ Features

- 🔢 **Prime Sieve Animation** — visualize the Sieve of Eratosthenes striking out composites in real time
- 🎹 **Piano Roll Display** — each prime lands on a scrolling piano roll, pitched and colored by its mathematical identity
- 🎵 **Multi-Instrument Timbres** — triangle synth, marimba, FM synth, and metal synth assigned based on prime properties
- 🧮 **Mathematical Mapping** — note, octave, and instrument driven by digit sum, prime gaps, twin-prime and Sophie Germain status
- 👯 **Twin Prime Highlighting** — visually distinguish twin prime pairs at a glance
- 🎛️ **Live Controls** — adjust BPM (60–200), prime limit, playback speed, and octave range on the fly
- 📥 **JSON Score Export** — download your generated melody as a structured, MIDI-like JSON file
- 🌗 **Light / Dark Theme** — polished UI in both modes with a glassmorphism navbar
- 📱 **Responsive Layout** — CSS Grid-powered design that works across screen sizes

---

## 🚀 Installation & Running

Make sure you have **Node.js v18+** installed, then run:

```bash
# 1. Clone the repository
git clone https://github.com/sami-23/PrimeComposer.git

# 2. Move into the project directory
cd PrimeComposer

# 3. Install dependencies
npm install

# 4. Start the server
npm start
```

Then open your browser and navigate to:

```
http://localhost:3000
```

> **Note:** The app uses Tone.js via CDN, so an internet connection is required on first load.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Server** | [Express](https://expressjs.com/) (Node.js) |
| **Audio Engine** | [Tone.js](https://tonejs.github.io/) v14 |
| **Frontend Logic** | Vanilla JavaScript (ES6+) |
| **Layout** | CSS Grid + Flexbox |
| **UI Framework** | Bootstrap 5.3 (dark theme) |
| **Typography** | Inter (Google Fonts) |
| **Icons** | Bootstrap Icons |

---

## 📸 Screenshot

![Screenshot](screenshot.png)

---

## 🙏 Credits

Built by **Sami Malik** using **Claude** (Anthropic) + **GPT-4o** (OpenAI) via [Project Factory](https://github.com/sami-23)