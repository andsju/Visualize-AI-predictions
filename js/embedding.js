// embedding.js — a tiny from-scratch word2vec-style skip-gram trainer.
//
// This is the part of prompt.md that says the model "learns patterns in
// those numbers... patterns that correspond to how words tend to follow one
// another" by repeatedly predicting context words and adjusting its internal
// parameters. Each word gets a vector of `dim` numbers; words that occur in
// similar contexts end up with similar (nearby) vectors. That "nearness" is
// exactly what the Explore/Analogy tabs in the app visualize.
//
// This is intentionally simple (no WebGL/WASM, no external libraries) so it
// can train directly in the browser on a few hundred sentences in well under
// a second.
"use strict";

var Embedding = (function () {
  function makeRng(seed) {
    let s = seed >>> 0;
    return function rand() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function sigmoid(x) {
    if (x > 20) return 1;
    if (x < -20) return 0;
    return 1 / (1 + Math.exp(-x));
  }

  // Builds a weighted sampler for negative sampling using the classic
  // unigram^0.75 distribution, returned as a cumulative-probability table
  // that is searched with binary search.
  function buildNegativeSampler(words, freq, rand) {
    const weights = words.map((w) => Math.pow(freq.get(w), 0.75));
    const total = weights.reduce((a, b) => a + b, 0);
    const cumulative = new Float64Array(weights.length);
    let acc = 0;
    for (let i = 0; i < weights.length; i++) {
      acc += weights[i] / total;
      cumulative[i] = acc;
    }
    return function sampleNegative(excludeIdx) {
      for (let tries = 0; tries < 10; tries++) {
        const r = rand();
        let lo = 0, hi = cumulative.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (cumulative[mid] < r) lo = mid + 1;
          else hi = mid;
        }
        if (lo !== excludeIdx) return lo;
      }
      return (excludeIdx + 1) % cumulative.length;
    };
  }

  function buildPairs(tokenizedSentences, wordToIndex, window) {
    const pairs = [];
    for (const toks of tokenizedSentences) {
      const idxs = toks.map((t) => wordToIndex.get(t));
      for (let i = 0; i < idxs.length; i++) {
        const lo = Math.max(0, i - window);
        const hi = Math.min(idxs.length - 1, i + window);
        for (let j = lo; j <= hi; j++) {
          if (j === i) continue;
          pairs.push(idxs[i], idxs[j]);
        }
      }
    }
    return pairs; // flattened [center0, context0, center1, context1, ...]
  }

  // Creates a steppable skip-gram-with-negative-sampling trainer so the
  // caller can run one epoch at a time (e.g. across animation frames) and
  // show real training progress instead of freezing the page for the whole
  // training run.
  // vocab: { words, wordToIndex, freq, tokenizedSentences } from NLP.buildVocab
  // opts: { dim, window, epochs, initialLr, negatives, seed }
  function createTrainer(vocab, opts) {
    opts = opts || {};
    const dim = opts.dim || 16;
    const window = opts.window || 2;
    const epochs = opts.epochs || 60;
    const initialLr = opts.initialLr || 0.05;
    const negatives = opts.negatives || 5;
    const rand = makeRng(opts.seed || 1);

    const { words, wordToIndex, freq, tokenizedSentences } = vocab;
    const V = words.length;

    const center = new Array(V);
    const context = new Array(V);
    for (let i = 0; i < V; i++) {
      center[i] = Float64Array.from({ length: dim }, () => (rand() - 0.5) / dim);
      context[i] = Float64Array.from({ length: dim }, () => (rand() - 0.5) / dim);
    }

    const sampleNegative = buildNegativeSampler(words, freq, rand);
    const pairs = buildPairs(tokenizedSentences, wordToIndex, window);
    const pairCount = pairs.length / 2;
    const order = Uint32Array.from({ length: pairCount }, (_, i) => i);

    function updatePair(vIn, vOut, label, lr) {
      let dot = 0;
      for (let d = 0; d < dim; d++) dot += vIn[d] * vOut[d];
      const grad = (label - sigmoid(dot)) * lr;
      for (let d = 0; d < dim; d++) {
        const inD = vIn[d];
        vIn[d] += grad * vOut[d];
        vOut[d] += grad * inD;
      }
    }

    let epoch = 0;

    return {
      totalEpochs: epochs,
      // Runs a single epoch over all training pairs. Returns false once
      // training is complete (further calls are no-ops).
      stepEpoch() {
        if (epoch >= epochs) return false;
        const lr = Math.max(initialLr * (1 - epoch / epochs), 0.0005);
        for (let i = order.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          const tmp = order[i];
          order[i] = order[j];
          order[j] = tmp;
        }
        for (let k = 0; k < order.length; k++) {
          const p = order[k] * 2;
          const centerIdx = pairs[p];
          const contextIdx = pairs[p + 1];
          const vIn = center[centerIdx];
          updatePair(vIn, context[contextIdx], 1, lr);
          for (let n = 0; n < negatives; n++) {
            const neg = sampleNegative(contextIdx);
            updatePair(vIn, context[neg], 0, lr);
          }
        }
        epoch++;
        return epoch < epochs;
      },
      progress() {
        return epoch / epochs;
      },
      getModel() {
        return { words, wordToIndex, dim, vectors: center };
      },
    };
  }

  function dot(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function norm(a) {
    return Math.sqrt(dot(a, a));
  }

  function cosineSimilarity(a, b) {
    const n = norm(a) * norm(b);
    return n === 0 ? 0 : dot(a, b) / n;
  }

  function euclideanDistance(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      s += d * d;
    }
    return Math.sqrt(s);
  }

  // Returns the topN words closest to `word` by cosine similarity.
  function nearest(model, word, topN, exclude) {
    const idx = model.wordToIndex.get(word);
    if (idx === undefined) return [];
    const excludeSet = new Set(exclude || []);
    excludeSet.add(idx);
    const v = model.vectors[idx];
    const scored = [];
    for (let i = 0; i < model.words.length; i++) {
      if (excludeSet.has(i)) continue;
      scored.push({
        word: model.words[i],
        similarity: cosineSimilarity(v, model.vectors[i]),
        distance: euclideanDistance(v, model.vectors[i]),
      });
    }
    scored.sort((a, b) => b.similarity - a.similarity);
    return scored.slice(0, topN);
  }

  // Classic word-analogy arithmetic: a is to b as c is to ? -> vec(b) - vec(a) + vec(c)
  function analogy(model, a, b, c, topN) {
    const ia = model.wordToIndex.get(a);
    const ib = model.wordToIndex.get(b);
    const ic = model.wordToIndex.get(c);
    if (ia === undefined || ib === undefined || ic === undefined) return [];
    const target = new Float64Array(model.dim);
    for (let d = 0; d < model.dim; d++) {
      target[d] = model.vectors[ib][d] - model.vectors[ia][d] + model.vectors[ic][d];
    }
    const excludeSet = new Set([ia, ib, ic]);
    const scored = [];
    for (let i = 0; i < model.words.length; i++) {
      if (excludeSet.has(i)) continue;
      scored.push({
        word: model.words[i],
        similarity: cosineSimilarity(target, model.vectors[i]),
      });
    }
    scored.sort((x, y) => y.similarity - x.similarity);
    return scored.slice(0, topN);
  }

  return { createTrainer, cosineSimilarity, euclideanDistance, nearest, analogy };
})();
