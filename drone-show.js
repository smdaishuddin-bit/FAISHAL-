(() => {
  "use strict";

  // =========================================================================
  // 0. HELPERS & MATH UTILITIES
  // =========================================================================
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const smootherstep = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };

  // =========================================================================
  // 1. SINGLE-STROKE DRONE FONT (4x6 units, y down)
  // =========================================================================
  const O_ = [[1,0],[3,0],[4,1],[4,5],[3,6],[1,6],[0,5],[0,1],[1,0]];
  const P_ = [[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]];
  const FONT_GLYPHS = {
    A: [[[0,6],[2,0],[4,6]], [[0.7,4],[3.3,4]]],
    B: [[[0,6],[0,0],[3,0],[4,1],[4,2],[3,3],[0,3]], [[3,3],[4,4],[4,5],[3,6],[0,6]]],
    C: [[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5]]],
    D: [[[0,0],[0,6],[2.5,6],[4,4.5],[4,1.5],[2.5,0],[0,0]]],
    E: [[[4,0],[0,0],[0,6],[4,6]], [[0,3],[3,3]]],
    F: [[[4,0],[0,0],[0,6]], [[0,3],[3,3]]],
    G: [[[4,1],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,3.5],[2.5,3.5]]],
    H: [[[0,0],[0,6]], [[4,0],[4,6]], [[0,3],[4,3]]],
    I: [[[1,0],[3,0]], [[2,0],[2,6]], [[1,6],[3,6]]],
    J: [[[4,0],[4,5],[3,6],[1,6],[0,5]]],
    K: [[[0,0],[0,6]], [[4,0],[0,3.5]], [[1.3,2.6],[4,6]]],
    L: [[[0,0],[0,6],[4,6]]],
    M: [[[0,6],[0,0],[2,3],[4,0],[4,6]]],
    N: [[[0,6],[0,0],[4,6],[4,0]]],
    O: [O_],
    P: [P_],
    Q: [O_, [[2.5,4.5],[4,6]]],
    R: [P_, [[2,3],[4,6]]],
    S: [[[4,1],[3,0],[1,0],[0,1],[0,2],[1,3],[3,3],[4,4],[4,5],[3,6],[1,6],[0,5]]],
    T: [[[0,0],[4,0]], [[2,0],[2,6]]],
    U: [[[0,0],[0,5],[1,6],[3,6],[4,5],[4,0]]],
    V: [[[0,0],[2,6],[4,0]]],
    W: [[[0,0],[1,6],[2,3],[3,6],[4,0]]],
    X: [[[0,0],[4,6]], [[4,0],[0,6]]],
    Y: [[[0,0],[2,3],[4,0]], [[2,3],[2,6]]],
    Z: [[[0,0],[4,0],[0,6],[4,6]]],
    0: [O_],
    1: [[[1,1],[2,0],[2,6]], [[1,6],[3,6]]],
    2: [[[0,1],[1,0],[3,0],[4,1],[4,2],[0,6],[4,6]]],
    3: [[[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[1.5,3]], [[3,3],[4,4],[4,5],[3,6],[1,6],[0,5]]],
    4: [[[3,6],[3,0],[0,4],[4,4]]],
    5: [[[4,0],[0,0],[0,3],[3,3],[4,4],[4,5],[3,6],[0,6]]],
    6: [[[4,0.5],[3,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[0,3]]],
    7: [[[0,0],[4,0],[1.5,6]]],
    8: [[[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[1,3],[0,4],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3]]],
    9: [[[4,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,5],[3,6],[1,6]]],
    "-": [[[1,3],[3,3]]],
    "!": [[[2,0],[2,4.2]], [[2,6],[2,6]]],
    ".": [[[2,6],[2,6]]],
    "♥": [[[2,6],[0,3],[0,1],[1,0],[2,1],[3,0],[4,1],[4,3],[2,6]]]
  };

  // =========================================================================
  // 2. WEB AUDIO FIRECRACKER SYNTHESIZER (live synthesized, no external files)
  // =========================================================================
  class FirecrackerAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.enabled = false;
      this.wanted = localStorage.getItem("droneShowSound") === "1";
    }

    initContext() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master gain 0.7 -> DynamicsCompressor (threshold -16, ratio 6)
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 6;
      comp.knee.value = 12;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;

      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // 2-second white-noise buffer
      const length = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    async toggle() {
      if (!this.enabled) {
        this.initContext();
        if (!this.ctx) return false;
        if (this.ctx.state === "suspended") {
          await this.ctx.resume();
        }
        this.enabled = true;
        this.wanted = true;
        localStorage.setItem("droneShowSound", "1");
      } else {
        this.enabled = false;
        this.wanted = false;
        localStorage.setItem("droneShowSound", "0");
      }
      return this.enabled;
    }

    async resumeIfWanted() {
      if (!this.wanted || this.enabled) return false;
      this.initContext();
      if (!this.ctx) return false;
      if (this.ctx.state === "suspended") {
        await this.ctx.resume();
      }
      if (this.ctx.state === "running") {
        this.enabled = true;
        return true;
      }
      return false;
    }

    makePanner(normX) {
      const pan = clamp(normX * 2 - 1, -1, 1);
      if (this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = pan;
        p.connect(this.master);
        return p;
      }
      return this.master;
    }

    playLaunch(normX, duration) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const dest = this.makePanner(normX);

      // Band-pass noise hiss 2.5 -> 5 kHz (gain 0.05)
      const hissSrc = this.ctx.createBufferSource();
      hissSrc.buffer = this.noiseBuffer;
      hissSrc.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(2500, now);
      filter.frequency.exponentialRampToValueAtTime(5000, now + duration);

      const hissGain = this.ctx.createGain();
      hissGain.gain.setValueAtTime(0.001, now);
      hissGain.gain.linearRampToValueAtTime(0.05, now + 0.06);
      hissGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      hissSrc.connect(filter);
      filter.connect(hissGain);
      hissGain.connect(dest);
      hissSrc.start(now);
      hissSrc.stop(now + duration + 0.02);

      // 55% get a sine whistle sliding from 700-1000 Hz to 1800-2700 Hz (gain 0.035)
      if (Math.random() < 0.55) {
        const osc = this.ctx.createOscillator();
        osc.type = "sine";
        const f0 = 700 + Math.random() * 300;
        const f1 = 1800 + Math.random() * 900;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + duration);

        const wGain = this.ctx.createGain();
        wGain.gain.setValueAtTime(0.001, now);
        wGain.gain.linearRampToValueAtTime(0.035, now + 0.08);
        wGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

        osc.connect(wGain);
        wGain.connect(dest);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      }
    }

    playBurst(normX, normY, isWillow) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      // Delayed 0.04-0.22 s, farther = later and quieter
      const distFactor = clamp(1 - normY * 0.65, 0, 1);
      const delay = 0.04 + distFactor * 0.18;
      const atten = 0.55 + (1 - distFactor) * 0.45;
      const t0 = this.ctx.currentTime + delay;
      const dest = this.makePanner(normX);

      // 1) Sine thump 95 -> 38 Hz over 0.45 s
      const thump = this.ctx.createOscillator();
      thump.type = "sine";
      thump.frequency.setValueAtTime(95, t0);
      thump.frequency.exponentialRampToValueAtTime(38, t0 + 0.45);

      const thumpGain = this.ctx.createGain();
      thumpGain.gain.setValueAtTime(0.001, t0);
      thumpGain.gain.linearRampToValueAtTime(0.55 * atten, t0 + 0.015);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);

      thump.connect(thumpGain);
      thumpGain.connect(dest);
      thump.start(t0);
      thump.stop(t0 + 0.48);

      // 2) Low-pass noise rumble 1200 -> 160 Hz over 1.2-2 s
      const rumbleDur = 1.2 + Math.random() * 0.8;
      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = this.noiseBuffer;
      rumbleSrc.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1200, t0);
      lp.frequency.exponentialRampToValueAtTime(160, t0 + rumbleDur);

      const rumbleGain = this.ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.001, t0);
      rumbleGain.gain.linearRampToValueAtTime(0.38 * atten, t0 + 0.025);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, t0 + rumbleDur);

      rumbleSrc.connect(lp);
      lp.connect(rumbleGain);
      rumbleGain.connect(dest);
      rumbleSrc.start(t0, Math.random() * 0.8);
      rumbleSrc.stop(t0 + rumbleDur + 0.03);

      // 3) 0.12 s high-pass noise crack
      const crackSrc = this.ctx.createBufferSource();
      crackSrc.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;

      const crackGain = this.ctx.createGain();
      crackGain.gain.setValueAtTime(0.42 * atten, t0);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);

      crackSrc.connect(hp);
      hp.connect(crackGain);
      crackGain.connect(dest);
      crackSrc.start(t0, Math.random());
      crackSrc.stop(t0 + 0.14);

      // 4) Willows (and 35% of others) crackle: 26-56 tiny 12-32 ms high-pass noise pops spread over 1.1 s
      if (isWillow || Math.random() < 0.35) {
        const popCount = 26 + Math.floor(Math.random() * 31);
        const startOffset = isWillow ? 1.4 : 0.8;
        for (let i = 0; i < popCount; i++) {
          const pt = t0 + startOffset + Math.random() * 1.1;
          const dur = 0.012 + Math.random() * 0.02;
          const pSrc = this.ctx.createBufferSource();
          pSrc.buffer = this.noiseBuffer;

          const pFilter = this.ctx.createBiquadFilter();
          pFilter.type = "highpass";
          pFilter.frequency.value = 2400 + Math.random() * 1800;

          const pGain = this.ctx.createGain();
          const amp = (0.12 + Math.random() * 0.14) * atten;
          pGain.gain.setValueAtTime(amp, pt);
          pGain.gain.exponentialRampToValueAtTime(0.001, pt + dur);

          pSrc.connect(pFilter);
          pFilter.connect(pGain);
          pGain.connect(dest);
          pSrc.start(pt, Math.random() * 1.5);
          pSrc.stop(pt + dur + 0.01);
        }
      }
    }
  }

  // =========================================================================
  // 3. PHOTO ANALYZER & DRONE PORTRAIT BUILDER (Section 2 & 4)
  // =========================================================================
  function analyzePhoto(img) {
    // Work on a small copy of the photo, 360 px wide (keep aspect)
    const runPipeline = (srcCanvas) => {
      const AW = 360;
      const AH = Math.max(60, Math.round((srcCanvas.height / srcCanvas.width) * AW));
      const work = document.createElement("canvas");
      work.width = AW;
      work.height = AH;
      const wctx = work.getContext("2d", { willReadFrequently: true });
      wctx.drawImage(srcCanvas, 0, 0, AW, AH);
      const imgData = wctx.getImageData(0, 0, AW, AH);
      const px = imgData.data;
      const N = AW * AH;

      // Helper to sample RGB & Alpha
      const rArr = new Float32Array(N);
      const gArr = new Float32Array(N);
      const bArr = new Float32Array(N);
      const aArr = new Uint8Array(N);
      let colorDiffSum = 0;
      for (let i = 0; i < N; i++) {
        const idx = i * 4;
        const r = px[idx], g = px[idx + 1], b = px[idx + 2], a = px[idx + 3];
        rArr[i] = r;
        gArr[i] = g;
        bArr[i] = b;
        aArr[i] = a;
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        colorDiffSum += mx - mn;
      }
      const isGrayscale = colorDiffSum / N < 16;

      // -------------------------------------------------------------------
      // 2a) Background removal
      // -------------------------------------------------------------------
      const samples = [];
      const upperLimit = Math.floor(AH * 0.62);
      for (let y = 0; y < AH; y++) {
        for (let x = 0; x < AW; x++) {
          const i = y * AW + x;
          if (aArr[i] < 128) continue;
          const isTop3 = y < 3;
          const isOuter3Upper = y < upperLimit && (x < 3 || x >= AW - 3);
          if (isTop3 || isOuter3Upper) {
            samples.push([rArr[i], gArr[i], bArr[i]]);
          }
        }
      }

      // Run k-means (k=4, 10 iterations) on background samples
      let clusters = [];
      if (samples.length >= 4) {
        const k = 4;
        for (let c = 0; c < k; c++) {
          const s = samples[Math.floor((c / k) * samples.length)];
          clusters.push([s[0], s[1], s[2]]);
        }
        const assign = new Int32Array(samples.length);
        for (let iter = 0; iter < 10; iter++) {
          const sumR = new Float64Array(k);
          const sumG = new Float64Array(k);
          const sumB = new Float64Array(k);
          const cnt = new Int32Array(k);
          for (let s = 0; s < samples.length; s++) {
            const [sr, sg, sb] = samples[s];
            let bestC = 0, bestD = Infinity;
            for (let c = 0; c < k; c++) {
              const dr = sr - clusters[c][0];
              const dg = sg - clusters[c][1];
              const db = sb - clusters[c][2];
              const d = dr * dr + dg * dg + db * db;
              if (d < bestD) { bestD = d; bestC = c; }
            }
            assign[s] = bestC;
            sumR[bestC] += sr;
            sumG[bestC] += sg;
            sumB[bestC] += sb;
            cnt[bestC]++;
          }
          for (let c = 0; c < k; c++) {
            if (cnt[c] > 0) {
              clusters[c] = [sumR[c] / cnt[c], sumG[c] / cnt[c], sumB[c] / cnt[c]];
            }
          }
        }
        // Drop clusters with under 10% of the samples
        const finalCnt = new Int32Array(k);
        for (let s = 0; s < samples.length; s++) finalCnt[assign[s]]++;
        const kept = [];
        for (let c = 0; c < k; c++) {
          if (finalCnt[c] >= samples.length * 0.1) kept.push(clusters[c]);
        }
        if (kept.length > 0) clusters = kept;
      } else if (samples.length > 0) {
        clusters = [samples[0]];
      } else {
        clusters = [[0, 0, 0]];
      }

      const bgDist = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let bestD = Infinity;
        const r = rArr[i], g = gArr[i], b = bArr[i];
        for (let c = 0; c < clusters.length; c++) {
          const dr = r - clusters[c][0];
          const dg = g - clusters[c][1];
          const db = b - clusters[c][2];
          const d = Math.sqrt(dr * dr + dg * dg + db * db);
          if (d < bestD) bestD = d;
        }
        bgDist[i] = bestD;
      }

      // 85th percentile of samples' bgDist
      const sampleDists = new Float32Array(samples.length);
      for (let s = 0; s < samples.length; s++) {
        const [sr, sg, sb] = samples[s];
        let bestD = Infinity;
        for (let c = 0; c < clusters.length; c++) {
          const dr = sr - clusters[c][0];
          const dg = sg - clusters[c][1];
          const db = sb - clusters[c][2];
          const d = Math.sqrt(dr * dr + dg * dg + db * db);
          if (d < bestD) bestD = d;
        }
        sampleDists[s] = bestD;
      }
      sampleDists.sort();
      const spread = sampleDists.length > 0 ? sampleDists[Math.floor(sampleDists.length * 0.85)] : 15;
      const tol = clamp(spread * 1.6 + 16, 24, 72);

      // Flood-fill helper from all 4 borders avoiding a protected oval
      const extractSubject = (ovalCx, ovalCy, ovalRx, ovalRy) => {
        const isBg = new Uint8Array(N);
        const queue = new Int32Array(N);
        let qHead = 0, qTail = 0;

        const inProtected = (x, y) => {
          const dx = (x - ovalCx) / ovalRx;
          const dy = (y - ovalCy) / ovalRy;
          return dx * dx + dy * dy <= 1.0;
        };

        const trySeed = (x, y) => {
          const i = y * AW + x;
          if (isBg[i]) return;
          if (aArr[i] < 128 || (!inProtected(x, y) && bgDist[i] < tol)) {
            isBg[i] = 1;
            queue[qTail++] = i;
          }
        };

        for (let x = 0; x < AW; x++) {
          trySeed(x, 0);
          trySeed(x, AH - 1);
        }
        for (let y = 0; y < AH; y++) {
          trySeed(0, y);
          trySeed(AW - 1, y);
        }

        while (qHead < qTail) {
          const idx = queue[qHead++];
          const x = idx % AW;
          const y = (idx - x) / AW;
          if (x > 0) trySeed(x - 1, y);
          if (x < AW - 1) trySeed(x + 1, y);
          if (y > 0) trySeed(x, y - 1);
          if (y < AH - 1) trySeed(x, y + 1);
        }

        // Also mark any remaining transparent pixels as background
        for (let i = 0; i < N; i++) {
          if (aArr[i] < 128) isBg[i] = 1;
        }

        // Keep only the largest connected piece of subject
        const compId = new Int32Array(N);
        let bestComp = 0, bestCount = 0, compCounter = 0;
        for (let i = 0; i < N; i++) {
          if (isBg[i] || compId[i] !== 0) continue;
          compCounter++;
          let count = 0;
          qHead = 0;
          qTail = 0;
          compId[i] = compCounter;
          queue[qTail++] = i;
          while (qHead < qTail) {
            const cur = queue[qHead++];
            count++;
            const cx = cur % AW;
            const cy = (cur - cx) / AW;
            if (cx > 0 && !isBg[cur - 1] && compId[cur - 1] === 0) {
              compId[cur - 1] = compCounter;
              queue[qTail++] = cur - 1;
            }
            if (cx < AW - 1 && !isBg[cur + 1] && compId[cur + 1] === 0) {
              compId[cur + 1] = compCounter;
              queue[qTail++] = cur + 1;
            }
            if (cy > 0 && !isBg[cur - AW] && compId[cur - AW] === 0) {
              compId[cur - AW] = compCounter;
              queue[qTail++] = cur - AW;
            }
            if (cy < AH - 1 && !isBg[cur + AW] && compId[cur + AW] === 0) {
              compId[cur + AW] = compCounter;
              queue[qTail++] = cur + AW;
            }
          }
          if (count > bestCount) {
            bestCount = count;
            bestComp = compCounter;
          }
        }

        const subject = new Uint8Array(N);
        let keptCount = 0;
        for (let i = 0; i < N; i++) {
          if (compId[i] === bestComp && bestComp > 0) {
            subject[i] = 1;
            keptCount++;
          }
        }
        return { subject, keptCount };
      };

      // First pass protected oval: centred at 50% x, 42% y, radii 13% W and 18% H
      let { subject, keptCount } = extractSubject(AW * 0.5, AH * 0.42, AW * 0.13, AH * 0.18);
      const frac = keptCount / N;
      const cantSeparate = frac < 0.05 || frac > 0.92;
      if (cantSeparate) {
        // Fallback: start with full non-transparent image for face finding, then soft head-and-shoulders oval
        for (let i = 0; i < N; i++) subject[i] = aArr[i] >= 128 ? 1 : 0;
      }

      // -------------------------------------------------------------------
      // 2b) Face finding
      // -------------------------------------------------------------------
      const lum = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        lum[i] = (0.299 * rArr[i] + 0.587 * gArr[i] + 0.114 * bArr[i]) / 255;
      }

      // Subject top Y
      let subjTopY = AH;
      for (let y = 0; y < AH; y++) {
        let found = false;
        for (let x = 0; x < AW; x++) {
          if (subject[y * AW + x]) { subjTopY = y; found = true; break; }
        }
        if (found) break;
      }
      if (subjTopY >= AH) subjTopY = 0;

      const candMask = new Uint8Array(N);
      if (!isGrayscale) {
        const skinB = [];
        const rawSkin = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
          if (!subject[i]) continue;
          const r = rArr[i], g = gArr[i], b = bArr[i];
          const Y = 0.299 * r + 0.587 * g + 0.114 * b;
          const Cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
          const Cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
          if (Y > 30 && Cr > 136 && Cr < 178 && Cb > 80 && Cb < 132 && r > b) {
            rawSkin[i] = 1;
            skinB.push(lum[i]);
          }
        }
        skinB.sort((a, b) => a - b);
        const p90 = skinB.length > 0 ? skinB[Math.floor(skinB.length * 0.9)] : 0.5;
        const minBright = 0.55 * p90;
        for (let i = 0; i < N; i++) {
          if (rawSkin[i] && lum[i] > minBright) candMask[i] = 1;
        }
      } else {
        const upperH = Math.floor(AH * 0.7);
        const vals = [];
        for (let y = 0; y < upperH; y++) {
          for (let x = 0; x < AW; x++) {
            const i = y * AW + x;
            if (subject[i]) vals.push(lum[i]);
          }
        }
        vals.sort((a, b) => a - b);
        const p62 = vals.length > 0 ? vals[Math.floor(vals.length * 0.62)] : 0.5;
        for (let y = 0; y < upperH; y++) {
          for (let x = 0; x < AW; x++) {
            const i = y * AW + x;
            if (subject[i] && lum[i] > p62) candMask[i] = 1;
          }
        }
      }

      // Find connected blobs
      const visited = new Uint8Array(N);
      const q = new Int32Array(N);
      const minBlobArea = Math.max(30, Math.floor(N * 0.0004));
      let bestScore = -1;
      let bestPixels = null;

      for (let i = 0; i < N; i++) {
        if (!candMask[i] || visited[i]) continue;
        let qh = 0, qt = 0;
        visited[i] = 1;
        q[qt++] = i;
        let minX = AW, maxX = 0, minY = AH, maxY = 0;
        let sumX = 0, sumY = 0;
        let touchesEdge = false;

        while (qh < qt) {
          const cur = q[qh++];
          const cx = cur % AW;
          const cy = (cur - cx) / AW;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
          sumX += cx;
          sumY += cy;
          if (cx === 0 || cx === AW - 1 || cy === 0 || cy === AH - 1) touchesEdge = true;

          if (cx > 0 && candMask[cur - 1] && !visited[cur - 1]) { visited[cur - 1] = 1; q[qt++] = cur - 1; }
          if (cx < AW - 1 && candMask[cur + 1] && !visited[cur + 1]) { visited[cur + 1] = 1; q[qt++] = cur + 1; }
          if (cy > 0 && candMask[cur - AW] && !visited[cur - AW]) { visited[cur - AW] = 1; q[q[qt++] = cur - AW] = cur - AW; }
          if (cy < AH - 1 && candMask[cur + AW] && !visited[cur + AW]) { visited[cur + AW] = 1; q[qt++] = cur + AW; }
        }

        const area = qt;
        if (area < minBlobArea) continue;

        const bw = Math.max(1, maxX - minX + 1);
        const bh = Math.max(1, maxY - minY + 1);
        const aspect = bh / bw;
        const fillRatio = area / (bw * bh);
        const shapeScore = (aspect >= 0.7 && aspect <= 3.0 ? 1.0 : 0.35) *
          (fillRatio > 0.4 ? 1.0 : fillRatio > 0.25 ? 0.6 : 0.3);
        const edgeFactor = touchesEdge ? 0.12 : 1.0;
        const sizeFactor = area > N * 0.25 ? 0.1 : 1.0;

        const cxMean = sumX / area;
        const cyMean = sumY / area;
        const centrality = Math.max(0.2, 1 - Math.abs(cxMean - AW * 0.5) / (AW * 0.65));
        const topDist = Math.max(0, cyMean - subjTopY);
        const topCloseness = Math.max(0.2, 1 - topDist / (AH * 0.75));

        const score = Math.sqrt(area) * shapeScore * edgeFactor * sizeFactor * centrality * topCloseness;
        if (score > bestScore) {
          bestScore = score;
          bestPixels = q.slice(0, area);
        }
      }

      let faceBox = { x: AW * 0.36, y: AH * 0.2, w: AW * 0.28, h: AW * 0.28 * 1.32 };
      if (bestPixels && bestPixels.length > 0) {
        let minY = AH, maxY = 0;
        for (let k = 0; k < bestPixels.length; k++) {
          const py = Math.floor(bestPixels[k] / AW);
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        const blobH = Math.max(1, maxY - minY + 1);
        const top45Limit = minY + Math.max(1, Math.round(blobH * 0.45));

        // Gather row widths & centres in TOP 45% of rows
        const rowMinX = new Int32Array(AH).fill(AW);
        const rowMaxX = new Int32Array(AH).fill(-1);
        let sumTopX = 0, topCnt = 0;
        for (let k = 0; k < bestPixels.length; k++) {
          const idx = bestPixels[k];
          const px = idx % AW;
          const py = (idx - px) / AW;
          if (py <= top45Limit) {
            if (px < rowMinX[py]) rowMinX[py] = px;
            if (px > rowMaxX[py]) rowMaxX[py] = px;
            sumTopX += px;
            topCnt++;
          }
        }
        const rowWidths = [];
        for (let y = minY; y <= top45Limit; y++) {
          if (rowMaxX[y] >= rowMinX[y]) {
            rowWidths.push(rowMaxX[y] - rowMinX[y] + 1);
          }
        }
        rowWidths.sort((a, b) => a - b);
        const fw = rowWidths.length > 0
          ? Math.max(24, rowWidths[Math.floor(rowWidths.length * 0.7)])
          : AW * 0.26;
        const fh = 1.32 * fw;
        const fcx = topCnt > 0 ? sumTopX / topCnt : AW * 0.5;
        const fy = Math.max(0, minY - 0.08 * fw);
        faceBox = { x: fcx - fw * 0.5, y: fy, w: fw, h: fh };
      }

      const faceCx = faceBox.x + faceBox.w * 0.5;
      const faceCy = faceBox.y + faceBox.h * 0.5;
      const faceRx = faceBox.w * 0.5 * 1.06;
      const faceRy = faceBox.h * 0.5 * 1.06;

      return {
        AW, AH, rArr, gArr, bArr, aArr, lum,
        subject, cantSeparate,
        extractSubject,
        faceBox, faceCx, faceCy, faceRx, faceRy
      };
    };

    // Initial pass on full image
    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = img.naturalWidth || img.width;
    baseCanvas.height = img.naturalHeight || img.height;
    baseCanvas.getContext("2d").drawImage(img, 0, 0);

    let res = runPipeline(baseCanvas);

    // 2c) Small person check (face height < 24% and width < 26% of frame)
    if (res.faceBox.h / res.AH < 0.24 && res.faceBox.w / res.AW < 0.26) {
      const scaleX = baseCanvas.width / res.AW;
      const scaleY = baseCanvas.height / res.AH;
      const fwOrig = res.faceBox.w * scaleX;
      const fhOrig = res.faceBox.h * scaleY;
      const fcxOrig = res.faceCx * scaleX;
      const fyOrig = res.faceBox.y * scaleY;

      const cropW = Math.min(baseCanvas.width, Math.round(fwOrig * 3.6));
      const cropH = Math.min(baseCanvas.height, Math.round(fhOrig * 3.3));
      const cropX = clamp(Math.round(fcxOrig - cropW * 0.5), 0, Math.max(0, baseCanvas.width - cropW));
      const cropY = clamp(Math.round(fyOrig - fhOrig * 0.75), 0, Math.max(0, baseCanvas.height - cropH));

      if (cropW > 60 && cropH > 60) {
        const cropCanvas = document.createElement("canvas");
        cropCanvas.width = cropW;
        cropCanvas.height = cropH;
        cropCanvas.getContext("2d").drawImage(baseCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
        res = runPipeline(cropCanvas);
      }
    }

    const { AW, AH, rArr, gArr, bArr, lum, faceBox, faceCx, faceCy, faceRx, faceRy } = res;
    const N = AW * AH;

    // Final background pass using 1.2x the face oval
    let subject;
    if (res.cantSeparate) {
      // Soft head-and-shoulders oval around the face
      subject = new Uint8Array(N);
      const hsCx = faceCx;
      const hsCy = faceCy + faceBox.h * 0.55;
      const hsRx = Math.max(AW * 0.34, faceBox.w * 1.45);
      const hsRy = Math.max(AH * 0.42, faceBox.h * 1.65);
      for (let y = 0; y < AH; y++) {
        for (let x = 0; x < AW; x++) {
          const dx = (x - hsCx) / hsRx;
          const dy = (y - hsCy) / hsRy;
          if (dx * dx + dy * dy <= 1.0 && res.aArr[y * AW + x] >= 128) {
            subject[y * AW + x] = 1;
          }
        }
      }
    } else {
      const pass2 = res.extractSubject(faceCx, faceCy, faceRx * 1.2, faceRy * 1.2);
      if (pass2.keptCount / N >= 0.05 && pass2.keptCount / N <= 0.92) {
        subject = pass2.subject;
      } else {
        subject = res.subject;
      }
    }

    // ---------------------------------------------------------------------
    // 2f) Bust shape: keep subject pixels with y < AH*0.985 - AH*0.06*dx^2
    // ---------------------------------------------------------------------
    const bust = new Uint8Array(N);
    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        const i = y * AW + x;
        if (!subject[i]) continue;
        const dx = (x - faceCx) / (AW * 0.5);
        const yLimit = AH * 0.985 - AH * 0.06 * dx * dx;
        if (y < yLimit) {
          bust[i] = 1;
        }
      }
    }

    // ---------------------------------------------------------------------
    // 2d) Exposure normalization inside subject
    // ---------------------------------------------------------------------
    const subjLums = [];
    for (let i = 0; i < N; i++) {
      if (subject[i]) subjLums.push(lum[i]);
    }
    subjLums.sort((a, b) => a - b);
    const p2 = subjLums.length > 0 ? subjLums[Math.floor(subjLums.length * 0.02)] : 0;
    const p985 = subjLums.length > 0 ? subjLums[Math.floor(subjLums.length * 0.985)] : 1;
    const span = Math.max(0.05, p985 - p2);

    const stretchedL = new Float32Array(N);
    const faceLums = [];
    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        const i = y * AW + x;
        const sl = clamp((lum[i] - p2) / span, 0, 1);
        stretchedL[i] = sl;
        const fdx = (x - faceCx) / faceRx;
        const fdy = (y - faceCy) / faceRy;
        if (bust[i] && fdx * fdx + fdy * fdy <= 1.0 && sl > 0.04) {
          faceLums.push(sl);
        }
      }
    }
    faceLums.sort((a, b) => a - b);
    const faceP60 = faceLums.length > 0 ? clamp(faceLums[Math.floor(faceLums.length * 0.6)], 0.08, 0.92) : 0.5;
    const gamma = Math.log(0.66) / Math.log(faceP60);

    const expR = new Float32Array(N);
    const expG = new Float32Array(N);
    const expB = new Float32Array(N);
    const expL = new Float32Array(N);

    for (let i = 0; i < N; i++) {
      const oldL = Math.max(1e-4, lum[i]);
      const newL = Math.pow(stretchedL[i], gamma);
      const ratio = newL / oldL;
      expR[i] = clamp(rArr[i] * ratio, 0, 255);
      expG[i] = clamp(gArr[i] * ratio, 0, 255);
      expB[i] = clamp(bArr[i] * ratio, 0, 255);
      expL[i] = newL;
    }

    // ---------------------------------------------------------------------
    // 2e) Skin map: average colour in centre half of the face oval
    // ---------------------------------------------------------------------
    let sumFR = 0, sumFG = 0, sumFB = 0, sumFL = 0, fCnt = 0;
    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        const i = y * AW + x;
        if (!bust[i]) continue;
        const fdx = (x - faceCx) / (faceRx * 0.5);
        const fdy = (y - faceCy) / (faceRy * 0.5);
        if (fdx * fdx + fdy * fdy <= 1.0) {
          sumFR += expR[i];
          sumFG += expG[i];
          sumFB += expB[i];
          sumFL += expL[i];
          fCnt++;
        }
      }
    }
    const avgFaceR = fCnt > 0 ? sumFR / fCnt : 190;
    const avgFaceG = fCnt > 0 ? sumFG / fCnt : 150;
    const avgFaceB = fCnt > 0 ? sumFB / fCnt : 125;
    const avgFaceL = fCnt > 0 ? sumFL / fCnt : 0.6;
    const FACE_L = Math.max(0.3, avgFaceL);

    const skinMap = new Uint8Array(N);
    const inFaceOval = new Uint8Array(N);
    let skinArea = 0;

    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        const i = y * AW + x;
        if (!bust[i]) continue;
        const fdx = (x - faceCx) / faceRx;
        const fdy = (y - faceCy) / faceRy;
        const insideOval = fdx * fdx + fdy * fdy <= 1.0;
        if (insideOval) inFaceOval[i] = 1;

        const dr = expR[i] - avgFaceR;
        const dg = expG[i] - avgFaceG;
        const db = expB[i] - avgFaceB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < 62 && expL[i] > 0.6 * avgFaceL) {
          skinMap[i] = 1;
        }
        if (insideOval || skinMap[i]) {
          skinArea++;
        }
      }
    }

    // Integral image of expL for fast 17x17 local average (Section 4)
    const stride = AW + 1;
    const integralL = new Float64Array((AH + 1) * stride);
    for (let y = 0; y < AH; y++) {
      let rowSum = 0;
      const rowOff = (y + 1) * stride;
      const prevOff = y * stride;
      for (let x = 0; x < AW; x++) {
        rowSum += expL[y * AW + x];
        integralL[rowOff + x + 1] = integralL[prevOff + x + 1] + rowSum;
      }
    }
    const localAvgL = (cx, cy, halfWin) => {
      const x0 = Math.max(0, Math.round(cx) - halfWin);
      const y0 = Math.max(0, Math.round(cy) - halfWin);
      const x1 = Math.min(AW - 1, Math.round(cx) + halfWin);
      const y1 = Math.min(AH - 1, Math.round(cy) + halfWin);
      const area = Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1));
      const sum =
        integralL[(y1 + 1) * stride + (x1 + 1)] -
        integralL[y0 * stride + (x1 + 1)] -
        integralL[(y1 + 1) * stride + x0] +
        integralL[y0 * stride + x0];
      return sum / area;
    };

    // 3x3 blurred brightness + Sobel gradient on non-skin bust pixels
    const blurL = new Float32Array(N);
    for (let y = 0; y < AH; y++) {
      for (let x = 0; x < AW; x++) {
        let s = 0, c = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= AH) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= AW) continue;
            s += expL[yy * AW + xx];
            c++;
          }
        }
        blurL[y * AW + x] = s / c;
      }
    }

    const gradMag = new Float32Array(N);
    const nonSkinGrads = [];
    for (let y = 1; y < AH - 1; y++) {
      for (let x = 1; x < AW - 1; x++) {
        const i = y * AW + x;
        if (!bust[i] || inFaceOval[i] || skinMap[i]) continue;
        // Ensure 3x3 neighborhood is inside bust so bottom curve isn't traced as hair
        if (!bust[i - AW] || !bust[i + AW] || !bust[i - 1] || !bust[i + 1]) continue;
        const gx =
          -blurL[i - AW - 1] + blurL[i - AW + 1] -
          2 * blurL[i - 1] + 2 * blurL[i + 1] -
          blurL[i + AW - 1] + blurL[i + AW + 1];
        const gy =
          -blurL[i - AW - 1] - 2 * blurL[i - AW] - blurL[i - AW + 1] +
          blurL[i + AW - 1] + 2 * blurL[i + AW] + blurL[i + AW + 1];
        const g = Math.sqrt(gx * gx + gy * gy);
        gradMag[i] = g;
        nonSkinGrads.push(g);
      }
    }
    nonSkinGrads.sort((a, b) => a - b);
    const gradCut = nonSkinGrads.length > 0 ? nonSkinGrads[Math.floor(nonSkinGrads.length * 0.62)] : 0;

    return {
      AW, AH,
      subject, bust, skinMap, inFaceOval,
      expR, expG, expB, expL,
      avgFaceR, avgFaceG, avgFaceB, FACE_L,
      faceBox, faceCx, faceCy, faceRx, faceRy,
      skinArea,
      localAvgL,
      gradMag, gradCut
    };
  }

  // =========================================================================
  // 4. DRONE PLACEMENT & COLOR MAPPING (Section 3 & 4)
  // =========================================================================
  function buildDronesForViewport(photoData, nameStr, W, H, horizon) {
    const cleanName = (nameStr || "").toUpperCase().slice(0, 24);
    const hasName = cleanName.trim().length > 0;
    const textH = hasName ? Math.min(H * 0.06, W * 0.1) : 0;
    const gap = hasName ? H * 0.02 : 0;
    const room = horizon - H * (W > H ? 0.14 : 0.11);

    const AW = photoData.AW;
    const AH = photoData.AH;
    const scale = Math.min((W * 0.9) / AW, (room - textH - gap) / AH);
    const portraitW = AW * scale;
    const portraitH = AH * scale;
    const spare = room - portraitH - gap - textH;
    const rawTop = W > H ? spare - H * 0.04 : spare * 0.45;
    const top = Math.max(H * 0.025, rawTop);
    const left = (W - portraitW) * 0.5;

    // Spacing sp & colour patch radius rad
    const sp = Math.max(
      5,
      Math.sqrt(
        (photoData.skinArea * scale * scale) /
          (2400 * 0.62 * clamp(portraitW / 900, 0.6, 1))
      )
    );
    const rad = Math.max(1, Math.round((sp / scale) * 0.4));

    // Spatial hash for fast minimum-distance queries in screen pixels
    const cellSize = sp;
    const gridCols = Math.ceil(W / cellSize) + 2;
    const gridRows = Math.ceil(H / cellSize) + 2;
    const buckets = new Map();

    const canPlace = (sx, sy, minDist) => {
      const gx = Math.floor(sx / cellSize);
      const gy = Math.floor(sy / cellSize);
      const rCells = Math.ceil(minDist / cellSize);
      const minD2 = minDist * minDist;
      for (let yy = gy - rCells; yy <= gy + rCells; yy++) {
        for (let xx = gx - rCells; xx <= gx + rCells; xx++) {
          const key = yy * gridCols + xx;
          const list = buckets.get(key);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const dx = p.x - sx;
            const dy = p.y - sy;
            if (dx * dx + dy * dy < minD2) return false;
          }
        }
      }
      return true;
    };

    const registerPoint = (sx, sy) => {
      const gx = Math.floor(sx / cellSize);
      const gy = Math.floor(sy / cellSize);
      const key = gy * gridCols + gx;
      let list = buckets.get(key);
      if (!list) {
        list = [];
        buckets.set(key, list);
      }
      list.push({ x: sx, y: sy });
    };

    // Sample patch average colour & metrics around photo pixel (px, py)
    const samplePatch = (px, py) => {
      const cx = clamp(Math.round(px), 0, AW - 1);
      const cy = clamp(Math.round(py), 0, AH - 1);
      let sr = 0, sg = 0, sb = 0, sl = 0;
      let cnt = 0, skinCnt = 0, darkCnt = 0, eyeDarkCnt = 0, eyeWhiteCnt = 0;
      const darkThresh = photoData.FACE_L * 0.38;

      for (let dy = -rad; dy <= rad; dy++) {
        const yy = cy + dy;
        if (yy < 0 || yy >= AH) continue;
        for (let dx = -rad; dx <= rad; dx++) {
          const xx = cx + dx;
          if (xx < 0 || xx >= AW) continue;
          const idx = yy * AW + xx;
          if (!photoData.bust[idx]) continue;
          const r = photoData.expR[idx];
          const g = photoData.expG[idx];
          const b = photoData.expB[idx];
          const l = photoData.expL[idx];
          sr += r;
          sg += g;
          sb += b;
          sl += l;
          cnt++;
          if (photoData.skinMap[idx]) skinCnt++;
          if (l < darkThresh) darkCnt++;
          if (l < photoData.FACE_L * 0.45) eyeDarkCnt++;
          if (l > photoData.FACE_L * 1.05 && Math.max(r, g, b) - Math.min(r, g, b) < 42) eyeWhiteCnt++;
        }
      }

      if (cnt === 0) {
        const idx = cy * AW + cx;
        return {
          r: photoData.expR[idx],
          g: photoData.expG[idx],
          b: photoData.expB[idx],
          L: photoData.expL[idx],
          skinFrac: photoData.skinMap[idx] ? 1 : 0,
          darkFrac: 0,
          hasEyeContrast: false
        };
      }
      return {
        r: sr / cnt,
        g: sg / cnt,
        b: sb / cnt,
        L: sl / cnt,
        skinFrac: skinCnt / cnt,
        darkFrac: darkCnt / cnt,
        hasEyeContrast: eyeDarkCnt > 0 && eyeWhiteCnt > 0
      };
    };

    // Map patch colour to vibrant drone LED RGB (Section 4)
    const mapDroneColor = (r, g, b, L, isSkinOrFace) => {
      let tr = r * 1.35 + 30;
      let tg = g * 1.35 + 20;
      let tb = b * 1.35 + 25;
      const mean = (tr + tg + tb) / 3;
      tr = Math.max(0, mean + (tr - mean) * 1.45);
      tg = Math.max(0, mean + (tg - mean) * 1.45);
      tb = Math.max(0, mean + (tb - mean) * 1.45);
      const maxCh = Math.max(1e-3, tr, tg, tb);
      const sc = 255 / maxCh;
      tr *= sc;
      tg *= sc;
      tb *= sc;

      if (isSkinOrFace) {
        const v = Math.min(1, 0.5 + 0.7 * Math.pow(Math.max(0, L), 0.9));
        tr *= v;
        tg *= v;
        tb *= v;
      } else {
        // Hair/clothes line drones: c*0.62 + 255*0.3
        tr = tr * 0.62 + 255 * 0.3;
        tg = tg * 0.62 + 255 * 0.3;
        tb = tb * 0.62 + 255 * 0.3;
      }
      return [
        clamp(Math.round(tr), 0, 255),
        clamp(Math.round(tg), 0, 255),
        clamp(Math.round(tb), 0, 255)
      ];
    };

    // RGB -> Hue (deg) & Saturation (0..1) for lip check
    const isLipColor = (r, g, b) => {
      const rn = r / 255, gn = g / 255, bn = b / 255;
      const max = Math.max(rn, gn, bn);
      const min = Math.min(rn, gn, bn);
      const d = max - min;
      const sat = max === 0 ? 0 : d / max;
      if (sat <= 0.3 || d === 0) return false;
      let h = 0;
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
      return h < 15 || h > 335;
    };

    // Average skin LED colour (for blinking eyelid fade)
    const skinLedColor = mapDroneColor(
      photoData.avgFaceR,
      photoData.avgFaceG,
      photoData.avgFaceB,
      photoData.FACE_L,
      true
    );

    const drones = [];
    const faceTopY = photoData.faceBox.y;
    const faceBotY = photoData.faceBox.y + photoData.faceBox.h;
    const headTopY = Math.max(0, faceTopY - photoData.faceBox.h * 0.35);

    const addPortraitDrone = (px, py, mode) => {
      const sx = left + px * scale;
      const sy = top + py * scale;
      const ix = clamp(Math.round(px), 0, AW - 1);
      const iy = clamp(Math.round(py), 0, AH - 1);
      const idx = iy * AW + ix;
      if (!photoData.bust[idx]) return;

      const onFace = photoData.inFaceOval[idx] === 1;
      const patch = samplePatch(px, py);
      const isSkinOrFace = onFace || patch.skinFrac > 0.5 || photoData.skinMap[idx] === 1;

      // Subtle fade near bottom of bust: 0.12 + 0.88 * smoothstep((AH*0.985 - y)/(AH*0.2))
      const baseAlpha = 0.12 + 0.88 * smoothstep((AH * 0.985 - py) / (AH * 0.2));

      // Face clarity check (eyes, brows, nostrils, smile become gaps)
      let isGap = false;
      if (onFace && mode !== "silhouette") {
        const local17 = photoData.localAvgL(px, py, 8);
        const lip = isLipColor(patch.r, patch.g, patch.b);
        if (
          patch.darkFrac > 0.3 ||
          (patch.L < local17 * 0.8 && !lip) ||
          patch.L < photoData.FACE_L * 0.6
        ) {
          isGap = true;
        }
      }

      // Eye region check for blinking
      const relFaceY = (py - faceTopY) / Math.max(1, photoData.faceBox.h);
      const inEyeBand = onFace && relFaceY >= 0.12 && relFaceY <= 0.5;
      const isEyeDrone = !isGap && inEyeBand && patch.hasEyeContrast;
      const isHiddenEyelid = isGap && inEyeBand && patch.L < photoData.FACE_L * 0.62;

      // Skip gaps unless they serve as a hidden eyelid drone during blinks
      if (isGap && !isHiddenEyelid) return;

      const rgb = isHiddenEyelid
        ? skinLedColor
        : mapDroneColor(patch.r, patch.g, patch.b, patch.L, isSkinOrFace);

      // Hair sway weight (non-face, dark)
      const isHair = !onFace && !isSkinOrFace && patch.L < 0.48;
      let hairWeight = 0;
      let hairSide = 0;
      if (isHair) {
        const downFrac = clamp((py - headTopY) / Math.max(1, AH - headTopY), 0, 1);
        const fdx = (px - photoData.faceCx) / photoData.faceRx;
        const fdy = (py - photoData.faceCy) / photoData.faceRy;
        const ovalDist = Math.sqrt(fdx * fdx + fdy * fdy);
        hairWeight = downFrac * smoothstep((ovalDist - 1.0) / 0.45);
        hairSide = px < photoData.faceCx ? -1 : 1;
      }

      drones.push({
        tx: sx,
        ty: sy,
        rgb,
        baseAlpha,
        isName: false,
        isEyeDrone,
        isHiddenEyelid,
        hairWeight,
        hairSide
      });
    };

    // ---------------------------------------------------------------------
    // 1) Silhouette: drones spaced evenly (min 0.92*sp) along REAL edge
    // ---------------------------------------------------------------------
    const edgePts = [];
    for (let y = 1; y < AH - 1; y++) {
      for (let x = 1; x < AW - 1; x++) {
        const i = y * AW + x;
        if (!photoData.bust[i]) continue;
        // Check if adjacent to real background (not just bust bottom curve)
        const nTop = photoData.subject[i - AW];
        const nBot = photoData.subject[i + AW];
        const nL = photoData.subject[i - 1];
        const nR = photoData.subject[i + 1];
        if (!nTop || !nBot || !nL || !nR) {
          // Compute inward normal pointing into subject
          const nx = (nR ? 1 : 0) - (nL ? 1 : 0);
          const ny = (nBot ? 1 : 0) - (nTop ? 1 : 0);
          const nLen = Math.hypot(nx, ny) || 1;
          edgePts.push({ x, y, inX: nx / nLen, inY: ny / nLen });
        }
      }
    }

    // Order edge points into continuous contour chains so spacing is even
    const usedEdge = new Uint8Array(edgePts.length);
    for (let start = 0; start < edgePts.length; start++) {
      if (usedEdge[start]) continue;
      let curIdx = start;
      while (curIdx !== -1) {
        usedEdge[curIdx] = 1;
        const ep = edgePts[curIdx];
        const sx = left + ep.x * scale;
        const sy = top + ep.y * scale;
        if (canPlace(sx, sy, 0.92 * sp)) {
          registerPoint(sx, sy);
          // Sample colour 2.2*rad inside the edge so there's no bright rim
          const sampleX = clamp(ep.x + ep.inX * 2.2 * rad, 0, AW - 1);
          const sampleY = clamp(ep.y + ep.inY * 2.2 * rad, 0, AH - 1);
          const patch = samplePatch(sampleX, sampleY);
          const onFace = photoData.inFaceOval[ep.y * AW + ep.x] === 1;
          const isSkinOrFace = onFace || patch.skinFrac > 0.5;
          const rgb = mapDroneColor(patch.r, patch.g, patch.b, patch.L, isSkinOrFace);
          const baseAlpha = 0.12 + 0.88 * smoothstep((AH * 0.985 - ep.y) / (AH * 0.2));
          const isHair = !onFace && !isSkinOrFace && patch.L < 0.48;
          let hairWeight = 0, hairSide = 0;
          if (isHair) {
            const downFrac = clamp((ep.y - headTopY) / Math.max(1, AH - headTopY), 0, 1);
            const fdx = (ep.x - photoData.faceCx) / photoData.faceRx;
            const fdy = (ep.y - photoData.faceCy) / photoData.faceRy;
            hairWeight = downFrac * smoothstep((Math.hypot(fdx, fdy) - 1.0) / 0.45);
            hairSide = ep.x < photoData.faceCx ? -1 : 1;
          }
          drones.push({
            tx: sx,
            ty: sy,
            rgb,
            baseAlpha,
            isName: false,
            isEyeDrone: false,
            isHiddenEyelid: false,
            hairWeight,
            hairSide
          });
        }

        // Find nearest unvisited edge pixel within 3 px
        let nextIdx = -1, bestD2 = 10;
        for (let j = 0; j < edgePts.length; j++) {
          if (usedEdge[j]) continue;
          const dx = edgePts[j].x - ep.x;
          const dy = edgePts[j].y - ep.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) {
            bestD2 = d2;
            nextIdx = j;
          }
        }
        curIdx = nextIdx;
      }
    }

    // ---------------------------------------------------------------------
    // 2) Skin FILL: hex grid (row step sp*0.866, odd rows shifted sp/2), min 0.62*sp
    // ---------------------------------------------------------------------
    const rowStep = sp * 0.866;
    let rowIdx = 0;
    for (let sy = top; sy <= top + portraitH; sy += rowStep, rowIdx++) {
      const xOffset = (rowIdx & 1) ? sp * 0.5 : 0;
      for (let sx = left + xOffset; sx <= left + portraitW; sx += sp) {
        const px = (sx - left) / scale;
        const py = (sy - top) / scale;
        const ix = Math.floor(px);
        const iy = Math.floor(py);
        if (ix < 0 || ix >= AW || iy < 0 || iy >= AH) continue;
        const idx = iy * AW + ix;
        if (!photoData.bust[idx]) continue;

        const patch = samplePatch(px, py);
        if (photoData.inFaceOval[idx] || patch.skinFrac > 0.5) {
          if (canPlace(sx, sy, 0.62 * sp)) {
            registerPoint(sx, sy);
            addPortraitDrone(px, py, "skin");
          }
        }
      }
    }

    // ---------------------------------------------------------------------
    // 3) Hair and clothes as LINES (never filled): strongest 38% gradient first, min 0.98*sp
    // ---------------------------------------------------------------------
    const lineCandidates = [];
    for (let y = 1; y < AH - 1; y++) {
      for (let x = 1; x < AW - 1; x++) {
        const i = y * AW + x;
        if (!photoData.bust[i] || photoData.inFaceOval[i] || photoData.skinMap[i]) continue;
        const g = photoData.gradMag[i];
        if (g >= photoData.gradCut && g > 0.01) {
          lineCandidates.push({ x, y, g });
        }
      }
    }
    lineCandidates.sort((a, b) => b.g - a.g);
    for (let k = 0; k < lineCandidates.length; k++) {
      const lc = lineCandidates[k];
      const sx = left + lc.x * scale;
      const sy = top + lc.y * scale;
      if (canPlace(sx, sy, 0.98 * sp)) {
        registerPoint(sx, sy);
        addPortraitDrone(lc.x, lc.y, "line");
      }
    }

    // ---------------------------------------------------------------------
    // Name: single-stroke drone font underneath portrait
    // ---------------------------------------------------------------------
    if (hasName) {
      const chars = Array.from(cleanName);
      const letterW = 4;
      const letterGap = 1.6;
      const totalUnitsW = chars.length * letterW + Math.max(0, chars.length - 1) * letterGap;
      let unit = textH / 6;
      if (totalUnitsW * unit > W * 0.82) {
        unit = (W * 0.82) / totalUnitsW;
      }
      const actualTextW = totalUnitsW * unit;
      const actualTextH = 6 * unit;
      const startX = (W - actualTextW) * 0.5;
      const startY = top + portraitH + gap + (textH - actualTextH) * 0.5;
      const stepPx = 0.78 * unit;
      const minDupDist = 0.7 * stepPx;
      const namePts = [];

      const pushNameDrone = (nx, ny) => {
        for (let i = 0; i < namePts.length; i++) {
          const dx = namePts[i].x - nx;
          const dy = namePts[i].y - ny;
          if (dx * dx + dy * dy < minDupDist * minDupDist) return;
        }
        namePts.push({ x: nx, y: ny });
        drones.push({
          tx: nx,
          ty: ny,
          rgb: [255, 196, 140],
          baseAlpha: 1,
          isName: true,
          isEyeDrone: false,
          isHiddenEyelid: false,
          hairWeight: 0,
          hairSide: 0
        });
      };

      for (let c = 0; c < chars.length; c++) {
        const ch = chars[c];
        const glyph = FONT_GLYPHS[ch];
        const gx0 = startX + c * (letterW + letterGap) * unit;
        if (!glyph) continue;
        for (let s = 0; s < glyph.length; s++) {
          const poly = glyph[s];
          if (poly.length === 1) {
            pushNameDrone(gx0 + poly[0][0] * unit, startY + poly[0][1] * unit);
            continue;
          }
          // Walk along polyline sampling every 0.78 units
          let segDist = 0;
          pushNameDrone(gx0 + poly[0][0] * unit, startY + poly[0][1] * unit);
          for (let p = 0; p < poly.length - 1; p++) {
            const x0 = gx0 + poly[p][0] * unit;
            const y0 = startY + poly[p][1] * unit;
            const x1 = gx0 + poly[p + 1][0] * unit;
            const y1 = startY + poly[p + 1][1] * unit;
            const len = Math.hypot(x1 - x0, y1 - y0);
            if (len < 1e-4) {
              pushNameDrone(x0, y0);
              continue;
            }
            let pos = stepPx - segDist;
            while (pos <= len + 1e-4) {
              const t = clamp(pos / len, 0, 1);
              pushNameDrone(lerp(x0, x1, t), lerp(y0, y1, t));
              pos += stepPx;
            }
            segDist = len - (pos - stepPx);
          }
        }
      }
    }

    // ---------------------------------------------------------------------
    // Section 5: Launch spots, Fibonacci sphere pairing & choreography setup
    // ---------------------------------------------------------------------
    const N_drones = drones.length;
    if (N_drones === 0) {
      return {
        drones: [],
        sp,
        skinLedColor,
        portraitRect: { x: left, y: top, w: portraitW, h: portraitH },
        facePivot: { x: left + photoData.faceCx * scale, y: top + faceBotY * scale },
        portraitH
      };
    }

    // Sort drones left-to-right by target x for launch rows
    const byX = drones.map((_, idx) => idx).sort((a, b) => drones[a].tx - drones[b].tx);
    const rows = 10;
    const cols = Math.max(1, Math.ceil(N_drones / rows));
    for (let rank = 0; rank < N_drones; rank++) {
      const d = drones[byX[rank]];
      const row = rank % rows;
      const col = Math.floor(rank / rows);
      const colFrac = cols > 1 ? col / (cols - 1) : 0.5;
      d.lx = W * 0.06 + colFrac * W * 0.88;
      d.ly = H * 0.975 + row * H * 0.0016;
      d.stagger = Math.random() * 0.22;
    }

    // Fibonacci sphere (N points, y from top to bottom)
    const spherePts = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N_drones; i++) {
      const y = N_drones > 1 ? 1 - (i / (N_drones - 1)) * 2 : 0; // +1 (top) to -1 (bottom)
      const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      spherePts.push({
        sx: Math.cos(theta) * rSlice,
        sy: -y, // screen y down: -1 is top, +1 is bottom
        sz: Math.sin(theta) * rSlice
      });
    }

    // Pair drone and sphere points by splitting sorted-by-y lists into round(sqrt(N)/1.4) bands
    const bands = Math.max(1, Math.round(Math.sqrt(N_drones) / 1.4));
    const dronesByY = drones.map((_, idx) => idx).sort((a, b) => drones[a].ty - drones[b].ty);
    const sphereByY = spherePts.map((_, idx) => idx).sort((a, b) => spherePts[a].sy - spherePts[b].sy);

    for (let b = 0; b < bands; b++) {
      const start = Math.floor((b / bands) * N_drones);
      const end = Math.floor(((b + 1) / bands) * N_drones);
      const dBand = dronesByY.slice(start, end).sort((a, b2) => drones[a].tx - drones[b2].tx);
      const sBand = sphereByY.slice(start, end).sort((a, b2) => spherePts[a].sx - spherePts[b2].sx);
      for (let i = 0; i < dBand.length; i++) {
        const spPt = spherePts[sBand[i]];
        drones[dBand[i]].gx = spPt.sx;
        drones[dBand[i]].gy = spPt.sy;
        drones[dBand[i]].gz = spPt.sz;
      }
    }

    const totalBlockH = portraitH + (hasName ? gap + textH : 0);
    const globeCenter = {
      x: W * 0.5,
      y: top + totalBlockH * 0.47
    };
    const globeRadius = 0.4 * Math.min(W, totalBlockH);

    return {
      drones,
      sp,
      skinLedColor,
      globeCenter,
      globeRadius,
      portraitRect: { x: left, y: top, w: portraitW, h: portraitH },
      facePivot: { x: left + photoData.faceCx * scale, y: top + faceBotY * scale },
      portraitH
    };
  }

  // =========================================================================
  // 5. MAIN DRONE SHOW CONTROLLER
  // =========================================================================
  class DroneShowApp {
    constructor() {
      this.canvas = document.getElementById("showCanvas");
      this.ctx = this.canvas.getContext("2d");
      this.welcomeOverlay = document.getElementById("welcomeOverlay");
      this.welcomeNameInput = document.getElementById("welcomeNameInput");
      this.dropOverlay = document.getElementById("dropOverlay");
      this.controlBar = document.getElementById("controlBar");
      this.photoInput = document.getElementById("photoInput");
      this.iconSoundOff = document.getElementById("iconSoundOff");
      this.iconSoundOn = document.getElementById("iconSoundOn");

      this.audio = new FirecrackerAudio();

      this.W = 0;
      this.H = 0;
      this.dpr = 1;
      this.horizon = 0;
      this.skylineCanvas = null;

      this.photoData = null;
      this.showData = null;
      this.hasPhoto = false;

      // URL query parameters ?photo=<url> and ?name=<NAME>
      const params = new URLSearchParams(window.location.search);
      const urlPhoto = params.get("photo");
      const urlName = params.get("name");

      const savedName = localStorage.getItem("droneShowName");
      const fallbackName = typeof window.DEFAULT_NAME === "string" ? window.DEFAULT_NAME : "";
      this.name = urlName !== null ? urlName : savedName !== null ? savedName : fallbackName;

      // Timeline state
      this.loopTime = 0;     // 0 .. 27 s
      this.totalTime = 0;    // continuous clock for alive breathing/blinking/sway
      this.lastTs = null;

      // Fireworks state
      this.rockets = [];
      this.sparks = [];
      this.flashes = [];
      this.nextLaunchTimer = 0.6;

      // UI auto-fade timer
      this.uiHideTimer = null;

      this.bindEvents();
      this.handleResize();

      // Determine initial photo source
      const initialSrc = urlPhoto || (typeof window.PHOTO_SRC === "string" && window.PHOTO_SRC.trim() ? window.PHOTO_SRC : null);
      if (initialSrc) {
        this.loadPhotoFromSrc(initialSrc);
      } else {
        this.showWelcome(true);
      }

      requestAnimationFrame((ts) => this.frame(ts));
    }

    showWelcome(show) {
      this.hasPhoto = !show;
      if (show) {
        this.welcomeNameInput.value = this.name;
        this.welcomeOverlay.classList.remove("hidden");
      } else {
        this.welcomeOverlay.classList.add("hidden");
      }
    }

    // ---------------------------------------------------------------------
    // 1. Pre-render skyline once per resize to an offscreen canvas
    // ---------------------------------------------------------------------
    buildSkyline() {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.round(this.W * this.dpr));
      off.height = Math.max(1, Math.round(this.H * this.dpr));
      const sctx = off.getContext("2d");
      sctx.scale(this.dpr, this.dpr);

      const W = this.W;
      const H = this.H;
      const horizon = H * 0.965;
      this.horizon = horizon;

      // Faint city glow behind buildings: 80% H to base
      const glow = sctx.createLinearGradient(0, H * 0.8, 0, horizon);
      glow.addColorStop(0, "rgba(70, 35, 90, 0)");
      glow.addColorStop(1, "rgba(90, 45, 80, 0.45)");
      sctx.fillStyle = glow;
      sctx.fillRect(0, H * 0.8, W, horizon - H * 0.8);

      // Buildings side by side
      const wScale = clamp(W / 1100, 0.45, 1);
      const hMult = W > H ? 0.1 : 0.07;
      let bx = 0;
      while (bx < W) {
        const bw = (18 + Math.random() * 55) * wScale;
        const r = Math.random();
        const bh = H * (0.03 + r * r * hMult);
        const by = horizon - bh;

        sctx.fillStyle = "#030306";
        sctx.fillRect(bx, by, bw + 0.6, bh + 1);

        // 12% get a 2px antenna of height 2.5% H
        if (Math.random() < 0.12) {
          const antH = H * 0.025;
          const antX = bx + bw * (0.25 + Math.random() * 0.5);
          sctx.fillRect(antX - 1, by - antH, 2, antH);
        }

        // Windows on a 6x7 px grid, 6% lit as 2x2 px dots in rgba(255, 190-240, 120, 0.25-0.6)
        for (let wy = by + 5; wy < horizon - 5; wy += 7) {
          for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
            if (Math.random() < 0.06) {
              const gVal = 190 + Math.floor(Math.random() * 51);
              const aVal = (0.25 + Math.random() * 0.35).toFixed(2);
              sctx.fillStyle = `rgba(255, ${gVal}, 120, ${aVal})`;
              sctx.fillRect(wx, wy, 2, 2);
            }
          }
        }

        bx += bw;
      }

      // Solid black below the base
      sctx.fillStyle = "#000000";
      sctx.fillRect(0, horizon, W, H - horizon + 2);

      this.skylineCanvas = off;
    }

    handleResize() {
      this.W = window.innerWidth;
      this.H = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
      this.buildSkyline();
      if (this.photoData) {
        this.showData = buildDronesForViewport(this.photoData, this.name, this.W, this.H, this.horizon);
      }
    }

    loadPhotoFromSrc(src) {
      const img = new Image();
      img.onload = () => {
        this.photoData = analyzePhoto(img);
        this.showData = buildDronesForViewport(this.photoData, this.name, this.W, this.H, this.horizon);
        this.showWelcome(false);
        this.loopTime = 0;
        this.rockets = [];
        this.sparks = [];
        this.flashes = [];
      };
      img.onerror = () => {
        this.showWelcome(true);
      };
      img.src = src;
    }

    loadPhotoFromFile(file) {
      if (!file || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target && typeof e.target.result === "string") {
          this.loadPhotoFromSrc(e.target.result);
        }
      };
      reader.readAsDataURL(file);
    }

    // ---------------------------------------------------------------------
    // 6. FIREWORKS ENGINE
    // ---------------------------------------------------------------------
    launchFirework(forceBurstNow = false, customPos = null) {
      const W = this.W;
      const horizon = this.horizon;
      const pad = Math.min(W, this.H) * 0.1;
      const pr = this.showData && this.hasPhoto ? this.showData.portraitRect : null;

      let tx = W * (0.04 + Math.random() * 0.92);
      let ty = horizon * (0.08 + Math.random() * 0.72);

      if (customPos) {
        tx = customPos.x;
        ty = customPos.y;
      } else if (pr) {
        // Re-pick up to 30 times to avoid a box around the portrait (padding 10% of short side)
        for (let attempt = 0; attempt < 30; attempt++) {
          const cx = W * (0.04 + Math.random() * 0.92);
          const cy = horizon * (0.08 + Math.random() * 0.72);
          const insideAvoid =
            cx >= pr.x - pad &&
            cx <= pr.x + pr.w + pad &&
            cy >= pr.y - pad &&
            cy <= pr.y + pr.h + pad;
          if (!insideAvoid) {
            tx = cx;
            ty = cy;
            break;
          }
        }
      }

      if (forceBurstNow) {
        this.createBurst(tx, ty, true);
        return;
      }

      const sx = clamp(tx + (Math.random() - 0.5) * W * 0.16, W * 0.04, W * 0.96);
      const sy = horizon;
      const dur = 0.9 + Math.random() * 0.6;

      this.rockets.push({
        sx, sy, tx, ty,
        elapsed: 0,
        dur,
        prevX: sx,
        prevY: sy
      });

      this.audio.playLaunch(tx / Math.max(1, W), dur);
    }

    createBurst(x, y, silent = false) {
      const count = 110 + Math.floor(Math.random() * 81);
      const baseSpeed = Math.min(this.W, this.H) * (0.2 + Math.random() * 0.12);
      const isRing = Math.random() < 0.3;
      const isWillow = Math.random() < 0.18;

      const palettes = [
        [0, 30],
        [45, 55],
        [120, 160],
        [190, 210],
        [280, 320],
        [330, 350]
      ];
      const pal = palettes[Math.floor(Math.random() * palettes.length)];
      const hue = pal[0] + Math.random() * (pal[1] - pal[0]);

      for (let i = 0; i < count; i++) {
        const angle = isRing
          ? (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.04
          : Math.random() * Math.PI * 2;
        const spd = isRing ? baseSpeed : baseSpeed * (0.25 + Math.pow(Math.random(), 0.55) * 0.85);
        const maxLife = isWillow ? 2.6 + Math.random() : 1.3 + Math.random() * 0.9;
        const drag = isWillow ? 1.6 : 1.1;

        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 0,
          maxLife,
          drag,
          isWillow,
          hue: hue + (Math.random() - 0.5) * 14
        });
      }

      this.flashes.push({
        x,
        y,
        age: 0,
        maxAge: 0.6,
        radius: 0.32 * Math.min(this.W, this.H),
        color: isWillow ? "255, 200, 120" : this.hslToRgbStr(hue, 100, 64)
      });

      if (!silent) {
        this.audio.playBurst(x / Math.max(1, this.W), y / Math.max(1, this.horizon), isWillow);
      }
    }

    hslToRgbStr(h, s, l) {
      const sn = s / 100;
      const ln = l / 100;
      const c = (1 - Math.abs(2 * ln - 1)) * sn;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = ln - c / 2;
      let r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      return `${Math.round((r + m) * 255)}, ${Math.round((g + m) * 255)}, ${Math.round((b + m) * 255)}`;
    }

    updateFireworks(dt, t) {
      const inPeak = this.hasPhoto && t >= 6 && t <= 20;
      this.nextLaunchTimer -= dt;
      if (this.nextLaunchTimer <= 0) {
        this.launchFirework(false);
        if (inPeak && Math.random() < 0.35) {
          this.launchFirework(false);
        }
        this.nextLaunchTimer = inPeak
          ? 0.3 + Math.random() * 0.5
          : 0.9 + Math.random() * 1.3;
      }

      // Rockets
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const rk = this.rockets[i];
        rk.elapsed += dt;
        const p = clamp(rk.elapsed / rk.dur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 2.2);
        const nx = lerp(rk.sx, rk.tx, ease);
        const ny = lerp(rk.sy, rk.ty, ease);
        rk.prevX = lerp(rk.sx, rk.tx, Math.max(0, ease - 0.08));
        rk.prevY = lerp(rk.sy, rk.ty, Math.max(0, ease - 0.08));
        rk.x = nx;
        rk.y = ny;
        if (p >= 1) {
          this.createBurst(rk.tx, rk.ty, false);
          this.rockets.splice(i, 1);
        }
      }

      // Sparks
      const grav = this.H * 0.09;
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          this.sparks.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-sp.drag * dt);
        sp.vx *= damp;
        sp.vy = sp.vy * damp + grav * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }

      // Flashes
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        this.flashes[i].age += dt;
        if (this.flashes[i].age >= this.flashes[i].maxAge) {
          this.flashes.splice(i, 1);
        }
      }
    }

    drawFireworks(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      // Soft radial flashes
      for (let i = 0; i < this.flashes.length; i++) {
        const fl = this.flashes[i];
        const a = 0.22 * (1 - fl.age / fl.maxAge);
        if (a <= 0.002) continue;
        const g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.radius);
        g.addColorStop(0, `rgba(${fl.color}, ${a.toFixed(3)})`);
        g.addColorStop(1, `rgba(${fl.color}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising rocket streaks
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 220, 180, 0.8)";
      for (let i = 0; i < this.rockets.length; i++) {
        const rk = this.rockets[i];
        ctx.beginPath();
        ctx.moveTo(rk.prevX, rk.prevY);
        ctx.lineTo(rk.x, rk.y);
        ctx.stroke();
      }

      // Sparks (1.8 px round line from pos minus 0.07 s of velocity)
      ctx.lineWidth = 1.8;
      for (let i = 0; i < this.sparks.length; i++) {
        const sp = this.sparks[i];
        const ratio = sp.life / sp.maxLife;
        let alpha = Math.pow(Math.max(0, 1 - ratio), 1.5);
        if (ratio > 0.6) {
          alpha *= 0.6 + 0.4 * Math.sin(40 * sp.life);
        }
        if (alpha <= 0.01) continue;

        ctx.strokeStyle = sp.isWillow
          ? `rgba(255, 200, 120, ${alpha.toFixed(3)})`
          : `hsla(${sp.hue.toFixed(1)}, 100%, 64%, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sp.x - sp.vx * 0.07, sp.y - sp.vy * 0.07);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ---------------------------------------------------------------------
    // 5. RENDER DRONES AT LOOP TIME t
    // ---------------------------------------------------------------------
    drawDrones(ctx, t, clockT, forceEyesOpen = false) {
      if (!this.hasPhoto || !this.showData || this.showData.drones.length === 0) return;
      const { drones, sp, skinLedColor, globeCenter, globeRadius, facePivot, portraitH } = this.showData;

      // Globe rotation: 2pi*(smootherstep((t-1.5)/6.5) + smootherstep((t-19.6)/6.5))
      const rot =
        Math.PI * 2 * (smootherstep((t - 1.5) / 6.5) + smootherstep((t - 19.6) / 6.5));
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      // Alive portrait transform (breathing + hair sway + blinking)
      const breathScale = 1 + 0.007 * Math.sin((Math.PI * 2 * clockT) / 4.8);
      const breathLift = -0.003 * portraitH;

      // Blink check: T mod 15.5 = 1.2, 5.1, 5.45, 9.6, 13.4 for 0.26 s
      let blinkAmount = 0;
      if (!forceEyesOpen && t >= 8.3 && t <= 19.3) {
        const modT = clockT % 15.5;
        const blinkStarts = [1.2, 5.1, 5.45, 9.6, 13.4];
        for (let b = 0; b < blinkStarts.length; b++) {
          const dtB = modT - blinkStarts[b];
          if (dtB >= 0 && dtB <= 0.26) {
            const u = dtB / 0.26;
            blinkAmount = Math.max(blinkAmount, Math.pow(Math.sin(Math.PI * u), 0.7));
          }
        }
      }

      // Portrait hold weight (smoothly active around 8.3..19.3)
      const holdWeight =
        smootherstep((t - 7.3) / 1.0) * (1 - smootherstep((t - 19.3) / 1.0));

      const dotR = Math.max(1.4, sp * 0.2);
      const coreR = dotR * 0.58;

      ctx.save();
      ctx.globalCompositeOperation = "source-over";

      for (let i = 0; i < drones.length; i++) {
        const d = drones[i];
        const stagger = d.stagger;

        // Per-drone staggered progress helper
        const prog = (t0, t1) => {
          const raw = (t - t0) / (t1 - t0);
          return smootherstep(clamp((raw - stagger) / (1 - stagger), 0, 1));
        };

        // Globe projected coordinates & depth brightness
        const rx = d.gx * cosR + d.gz * sinR;
        const rz = -d.gx * sinR + d.gz * cosR;
        const ry = d.gy;
        const persp = 1.25 / (1.6 - rz * 0.5);
        const globeX = globeCenter.x + rx * globeRadius * persp;
        const globeY = globeCenter.y + ry * globeRadius * persp;
        const globeBright = 0.35 + 0.65 * ((rz + 1) * 0.5);

        // Alive target coordinates (portrait + subtle breathing + hair sway)
        let targetX = d.tx;
        let targetY = d.ty;
        if (!d.isName && holdWeight > 0) {
          let ax = facePivot.x + (d.tx - facePivot.x) * breathScale;
          let ay = facePivot.y + (d.ty - facePivot.y) * breathScale + breathLift;
          if (d.hairWeight > 0) {
            const w = d.hairWeight;
            const y = d.ty;
            ax +=
              w * (3.4 * Math.sin(1.1 * clockT - y * 0.011) + Math.sin(2.3 * clockT + y * 0.03)) +
              w * d.hairSide * 1.1 * Math.sin(0.55 * clockT - y * 0.0055);
            ay += w * 0.6 * Math.sin(1.1 * clockT - y * 0.011 + 1.3);
          }
          targetX = lerp(d.tx, ax, holdWeight);
          targetY = lerp(d.ty, ay, holdWeight);
        }

        // Continuous position & brightness across all 7 timeline phases
        let x, y, alpha;
        if (t < 1.2) {
          x = d.lx;
          y = d.ly;
          alpha = 0.5 * smootherstep(clamp((t - stagger * 2.5) / 0.5, 0, 1));
        } else if (t < 4.0) {
          const q = prog(1.2, 4.0);
          x = lerp(d.lx, globeX, q);
          y = lerp(d.ly, globeY, q);
          alpha = lerp(0.5, globeBright, q);
        } else if (t < 4.8) {
          x = globeX;
          y = globeY;
          alpha = globeBright;
        } else if (t < 8.3) {
          const q = prog(4.8, 8.3);
          x = lerp(globeX, targetX, q);
          y = lerp(globeY, targetY, q);
          alpha = lerp(globeBright, d.baseAlpha, q);
        } else if (t < 19.3) {
          x = targetX;
          y = targetY;
          alpha = d.baseAlpha;
        } else if (t < 22.8) {
          const q = prog(19.3, 22.8);
          x = lerp(targetX, globeX, q);
          y = lerp(targetY, globeY, q);
          alpha = lerp(d.baseAlpha, globeBright, q);
        } else if (t < 26.2) {
          const q = prog(22.8, 26.2);
          x = lerp(globeX, d.lx, q);
          y = lerp(globeY, d.ly, q);
          const fadeOut = 1 - smootherstep(clamp((t - 26.0) / 1.0, 0, 1));
          alpha = lerp(globeBright, 0.5, q) * fadeOut;
        } else {
          x = d.lx;
          y = d.ly;
          const fadeOut = 1 - smootherstep(clamp((t - 26.0) / 1.0, 0, 1));
          alpha = 0.5 * fadeOut;
        }

        // Hidden eyelid drones only light up during blinks
        let r = d.rgb[0];
        let g = d.rgb[1];
        let b = d.rgb[2];
        if (d.isHiddenEyelid) {
          if (blinkAmount <= 0.01) continue;
          alpha *= blinkAmount;
        } else if (d.isEyeDrone && blinkAmount > 0.01) {
          r = Math.round(lerp(r, skinLedColor[0], blinkAmount));
          g = Math.round(lerp(g, skinLedColor[1], blinkAmount));
          b = Math.round(lerp(b, skinLedColor[2], blinkAmount));
        }

        if (alpha <= 0.01) continue;

        // Outer solid LED circle
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
        ctx.fill();

        // Hot core mixed 70% toward white
        const cr = Math.round(r * 0.3 + 255 * 0.7);
        const cg = Math.round(g * 0.3 + 255 * 0.7);
        const cb = Math.round(b * 0.3 + 255 * 0.7);
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, coreR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // ---------------------------------------------------------------------
    // Full frame render
    // ---------------------------------------------------------------------
    renderScene(ctx, t, clockT, forceEyesOpen = false) {
      const W = this.W;
      const H = this.H;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Sky vertical gradient #010207 (top) to #0a0b1a (at skyline), repainted every frame
      const sky = ctx.createLinearGradient(0, 0, 0, this.horizon);
      sky.addColorStop(0, "#010207");
      sky.addColorStop(1, "#0a0b1a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 2. Fireworks behind the drones
      this.drawFireworks(ctx);

      // 3. Drones
      this.drawDrones(ctx, t, clockT, forceEyesOpen);

      ctx.restore();

      // 4. Pre-rendered skyline drawn on top of everything each frame
      if (this.skylineCanvas) {
        ctx.drawImage(this.skylineCanvas, 0, 0);
      }
    }

    frame(ts) {
      if (this.lastTs === null) this.lastTs = ts;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;

      this.totalTime += dt;
      if (this.hasPhoto) {
        this.loopTime = (this.loopTime + dt) % 27;
      }

      this.updateFireworks(dt, this.loopTime);
      this.renderScene(this.ctx, this.loopTime, this.totalTime, false);

      requestAnimationFrame((nextTs) => this.frame(nextTs));
    }

    // ---------------------------------------------------------------------
    // 8. SAVE COMPLETE DRONE SNAPSHOT (at any moment)
    // ---------------------------------------------------------------------
    saveSnapshot() {
      // Save live fireworks state
      const savedRockets = this.rockets;
      const savedSparks = this.sparks;
      const savedFlashes = this.flashes;

      // Build 6 silent, freshly made bursts in a ring around the portrait, advanced ~0.55 s
      this.rockets = [];
      this.sparks = [];
      this.flashes = [];

      const cx = this.showData ? this.showData.globeCenter.x : this.W * 0.5;
      const cy = this.showData ? this.showData.globeCenter.y : this.H * 0.42;
      const rx = this.showData
        ? Math.min(this.W * 0.44, this.showData.portraitRect.w * 0.65 + Math.min(this.W, this.H) * 0.14)
        : this.W * 0.34;
      const ry = this.showData
        ? Math.min(this.horizon * 0.42, this.showData.portraitRect.h * 0.58 + Math.min(this.W, this.H) * 0.12)
        : this.H * 0.28;

      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 - Math.PI * 0.15;
        const bx = clamp(cx + Math.cos(ang) * rx, this.W * 0.06, this.W * 0.94);
        const by = clamp(cy + Math.sin(ang) * ry, this.horizon * 0.08, this.horizon * 0.8);
        this.createBurst(bx, by, true);
      }

      // Advance the 6 bursts by ~0.55 s in small steps so they are open
      const stepDt = 0.05;
      for (let s = 0; s < 11; s++) {
        const grav = this.H * 0.09;
        for (let i = 0; i < this.sparks.length; i++) {
          const sp = this.sparks[i];
          sp.life += stepDt;
          const damp = Math.exp(-sp.drag * stepDt);
          sp.vx *= damp;
          sp.vy = sp.vy * damp + grav * stepDt;
          sp.x += sp.vx * stepDt;
          sp.y += sp.vy * stepDt;
        }
        for (let i = 0; i < this.flashes.length; i++) {
          this.flashes[i].age += stepDt;
        }
      }

      // Render one held portrait frame at t = 14 s with eyes open
      this.renderScene(this.ctx, 14.0, 2.0, true);

      const safeName = (this.name.trim() || "portrait")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "portrait";
      const link = document.createElement("a");
      link.download = `${safeName}-drone-show.png`;
      link.href = this.canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Restore live show state immediately
      this.rockets = savedRockets;
      this.sparks = savedSparks;
      this.flashes = savedFlashes;
      this.renderScene(this.ctx, this.loopTime, this.totalTime, false);
    }

    // ---------------------------------------------------------------------
    // 8. UI, KEYBOARD SHORTCUTS & AUTO-FADE
    // ---------------------------------------------------------------------
    bumpUiVisibility() {
      this.controlBar.classList.remove("faded");
      clearTimeout(this.uiHideTimer);
      this.uiHideTimer = setTimeout(() => {
        this.controlBar.classList.add("faded");
      }, 2800);
    }

    updateSoundIcons(on) {
      if (on) {
        this.iconSoundOff.classList.add("hidden");
        this.iconSoundOn.classList.remove("hidden");
      } else {
        this.iconSoundOn.classList.add("hidden");
        this.iconSoundOff.classList.remove("hidden");
      }
    }

    promptName() {
      const next = window.prompt("Name to write in drones (up to 24 characters, leave empty for none):", this.name);
      if (next === null) return;
      this.name = next.slice(0, 24);
      localStorage.setItem("droneShowName", this.name);
      if (this.photoData) {
        this.showData = buildDronesForViewport(this.photoData, this.name, this.W, this.H, this.horizon);
      }
    }

    bindEvents() {
      window.addEventListener("resize", () => this.handleResize());

      // Activity wakes control bar & resumes saved sound preference on first click
      const onActivity = () => this.bumpUiVisibility();
      window.addEventListener("mousemove", onActivity, { passive: true });
      window.addEventListener("touchstart", onActivity, { passive: true });
      this.bumpUiVisibility();

      // Clicking the sky jumps straight to the reveal (t = 4.8 s)
      this.canvas.addEventListener("click", async () => {
        const resumed = await this.audio.resumeIfWanted();
        if (resumed) this.updateSoundIcons(true);
        if (this.hasPhoto) {
          this.loopTime = 4.8;
        }
      });

      // Control bar buttons
      document.getElementById("btnPhoto").addEventListener("click", (e) => {
        e.stopPropagation();
        this.photoInput.click();
      });

      document.getElementById("btnName").addEventListener("click", (e) => {
        e.stopPropagation();
        this.promptName();
      });

      document.getElementById("btnReplay").addEventListener("click", (e) => {
        e.stopPropagation();
        this.loopTime = 0;
      });

      document.getElementById("btnSave").addEventListener("click", (e) => {
        e.stopPropagation();
        this.saveSnapshot();
      });

      document.getElementById("btnSound").addEventListener("click", async (e) => {
        e.stopPropagation();
        const isOn = await this.audio.toggle();
        this.updateSoundIcons(isOn);
      });

      // File chooser
      this.photoInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) this.loadPhotoFromFile(file);
        e.target.value = "";
      });

      // Welcome screen controls
      document.getElementById("welcomeChooseBtn").addEventListener("click", () => {
        const entered = this.welcomeNameInput.value.trim().slice(0, 24);
        this.name = entered;
        localStorage.setItem("droneShowName", this.name);
        this.photoInput.click();
      });

      this.welcomeNameInput.addEventListener("input", () => {
        this.name = this.welcomeNameInput.value.slice(0, 24);
        localStorage.setItem("droneShowName", this.name);
      });

      // Drag and drop anywhere on page
      let dragDepth = 0;
      window.addEventListener("dragenter", (e) => {
        e.preventDefault();
        dragDepth++;
        this.dropOverlay.classList.remove("hidden");
      });
      window.addEventListener("dragover", (e) => {
        e.preventDefault();
      });
      window.addEventListener("dragleave", () => {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) this.dropOverlay.classList.add("hidden");
      });
      window.addEventListener("drop", (e) => {
        e.preventDefault();
        dragDepth = 0;
        this.dropOverlay.classList.add("hidden");
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) this.loadPhotoFromFile(file);
      });

      // Keyboard shortcuts: U photo, N name, R replay, S save, M sound
      window.addEventListener("keydown", async (e) => {
        if (document.activeElement === this.welcomeNameInput) return;
        const k = e.key.toLowerCase();
        if (k === "u") {
          this.photoInput.click();
        } else if (k === "n") {
          this.promptName();
        } else if (k === "r") {
          this.loopTime = 0;
        } else if (k === "s") {
          e.preventDefault();
          this.saveSnapshot();
        } else if (k === "m") {
          const isOn = await this.audio.toggle();
          this.updateSoundIcons(isOn);
        }
      });
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new DroneShowApp();
  });
})();
