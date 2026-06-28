"use strict";
// Sakura Variation Inspired By M.M. — Node version
//   https://dm99x.net/sakura_variation/sakura_variation.html
//
// The computer's real, whole-system CPU usage becomes the "breath" that bends
// and varies the "Sakura Sakura" melody in real time.  While it plays, run
// something heavy (a build, an export) and the rising CPU makes the tone
// brighter, quicker, and bends the pitch microtonally upward.
//
//   npm install speaker
//   node sakura_variation_node.js
//
// Copyright (C) 2026  Daisuke Matsuoka
// SPDX-License-Identifier: GPL-3.0-or-later
//
// This program is free software: you can redistribute it and/or modify it
// under the terms of the GNU General Public License as published by the Free
// Software Foundation, either version 3 of the License, or (at your option)
// any later version.  It is distributed WITHOUT ANY WARRANTY.  See the GNU
// General Public License <https://www.gnu.org/licenses/> or the LICENSE file.

const os = require("os");
const { Readable } = require("stream");

let Speaker;
try { Speaker = require("speaker"); }
catch (e) {
  console.error("\n'speaker' not found.  Run  npm install speaker  first.\n");
  process.exit(1);
}

// ---- constants ----------------------------------------------------------
const SR = 44100;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mtof  = m => 440 * Math.pow(2, (m - 69) / 12);

// ---- musical material (same as the web version) -------------------------
const MOTIF = [
  [69,1],[69,1],[71,2], [69,1],[69,1],[71,2],
  [71,1],[72,1],[71,1],[69,1],[71,1],[69,2]
]; // [midi, beats] — Sakura Sakura opening, "in" scale on A

const PCS = [9,11,0,4,5];                 // A B C E F
const SCALE = [];
for (let o = 3; o <= 6; o++) for (const pc of PCS) SCALE.push(pc + 12 * (o + 1));
SCALE.sort((a,b)=>a-b);
function nudge(midi, steps){
  let i = SCALE.indexOf(midi);
  if (i < 0) i = SCALE.reduce((b,m,k)=>Math.abs(m-midi)<Math.abs(SCALE[b]-midi)?k:b,0);
  return SCALE[clamp(i + steps, 0, SCALE.length - 1)];
}
const BPM = 72;
const beat = () => 60 / BPM;

// ---- breath from REAL machine state -------------------------------------
let breath = 0;                  // -1 (exhale / idle) .. +1 (inhale / busy)
let lastCpus = os.cpus();
const NCPU = lastCpus.length;

function cpuUtil(){               // whole-system utilization since last call, 0..1
  const c = os.cpus();
  let idle = 0, total = 0;
  for (let i = 0; i < c.length; i++){
    const a = lastCpus[i].times, b = c[i].times;
    idle  += b.idle - a.idle;
    total += (b.user-a.user)+(b.nice-a.nice)+(b.sys-a.sys)+(b.idle-a.idle)+(b.irq-a.irq);
  }
  lastCpus = c;
  return total > 0 ? clamp(1 - idle/total, 0, 1) : 0;
}

setInterval(() => {
  const util = cpuUtil();                                   // the "reality"
  const slow = Math.sin(Date.now() / 9000 * 2 * Math.PI);   // slow clock breath, alive when idle
  breath = clamp(0.65 * (util * 2 - 1) + 0.35 * slow, -1, 1);

  const n = Math.round((breath * 0.5 + 0.5) * 22);
  const bar = "=".repeat(n) + " ".repeat(22 - n);
  process.stdout.write(
    `\r息 [${bar}]  CPU ${(util*100).toFixed(0).padStart(3)}%  load1 ${os.loadavg()[0].toFixed(2)} /${NCPU}   `
  );
}, 200);

// ---- synth --------------------------------------------------------------
let voices = [];
let sampleClock = 0, nextStepSample = 0, stepIndex = 0, masterLvl = 0;

function spawnNote(){
  const [baseMidi, beats] = MOTIF[stepIndex];
  const dur = beats * beat() * (1 + breath * 0.08);          // breath rubato

  let midi = baseMidi;
  const pPitch = clamp(0.04 + Math.abs(breath) * 0.12, 0, 0.5);
  if (Math.random() < pPitch){
    const big = Math.random() < 0.15, dir = Math.random() < 0.5 ? -1 : 1;
    midi = nudge(baseMidi, dir * (big ? 2 : 1));
  }
  const rest = Math.abs(breath) < 0.18 && Math.random() < 0.05;   // breath-made "ma"
  if (!rest){
    voices.push({
      freq: mtof(midi), phase: 0, lp: 0, n: 0,
      len: Math.floor(dur * 0.92 * SR),
      gain: clamp(0.16 + breath * 0.05, 0.04, 0.34)
    });
  }
  stepIndex = (stepIndex + 1) % MOTIF.length;
  return Math.floor(dur * SR);
}

class Synth extends Readable {
  _read(){
    const frames = 2048;
    const buf = Buffer.allocUnsafe(frames * 2);   // 16-bit mono
    for (let i = 0; i < frames; i++){
      if (sampleClock >= nextStepSample) nextStepSample += spawnNote();

      const t = sampleClock / SR;
      // continuous microtonal bend: breath + slow independent waver (cents)
      const bendCents = breath * 28 + Math.sin(2 * Math.PI * 0.13 * t) * 7;
      const ratio = Math.pow(2, bendCents / 1200);
      const cutoff = clamp(750 * (1 + breath * 1.6), 220, 6500);
      const a = 1 - Math.exp(-2 * Math.PI * cutoff / SR);
      const A = 0.05 * SR;

      let mix = 0;
      for (let v = voices.length - 1; v >= 0; v--){
        const o = voices[v];
        o.phase += 2 * Math.PI * (o.freq * ratio) / SR;
        if (o.phase >= 2 * Math.PI) o.phase -= 2 * Math.PI;
        // soft tone with a few overtones (pure; no undertones — see README)
        let s = (Math.sin(o.phase) + 0.25 * Math.sin(3*o.phase) + 0.12 * Math.sin(5*o.phase)) * 0.7;
        o.lp += a * (s - o.lp); s = o.lp;                    // one-pole lowpass
        const env = o.n < A ? o.n / A : Math.exp(-(o.n - A) / (o.len * 0.45));
        mix += s * o.gain * env;
        o.n++;
        if (o.n > o.len && env < 0.001) voices.splice(v, 1);
      }

      masterLvl += (0.9 - masterLvl) * 0.00005;              // gentle fade-in
      const y = Math.tanh(mix * masterLvl * 1.2);            // soft clip
      buf.writeInt16LE((clamp(y, -1, 1) * 32767) | 0, i * 2);
      sampleClock++;
    }
    this.push(buf);
  }
}

// ---- run ----------------------------------------------------------------
const speaker = new Speaker({ channels: 1, bitDepth: 16, sampleRate: SR, signed: true });
console.log("Sakura Variation — Node version.  The busier the CPU, the brighter, quicker, and higher the tone bends.");
console.log("Press Ctrl+C to stop.  Run something heavy and listen to it respond.\n");
new Synth().pipe(speaker);

process.on("SIGINT", () => { process.stdout.write("\nstopped.\n"); process.exit(0); });
