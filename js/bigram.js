// bigram.js — the simplest possible next-word predictor.
//
// This directly demonstrates the "Eiffel Tower is in..." example from
// prompt.md: given the previous word, count how often every other word
// followed it anywhere in the training corpus, then rank candidates by that
// frequency. It's a (very) simplified stand-in for how a real language model
// turns learned statistics into a probability for "what comes next".
"use strict";

var Bigram = (function () {
  function build(tokenizedSentences) {
    const counts = new Map(); // prevWord -> Map(nextWord -> count)
    for (const toks of tokenizedSentences) {
      for (let i = 0; i < toks.length - 1; i++) {
        const prev = toks[i];
        const next = toks[i + 1];
        if (!counts.has(prev)) counts.set(prev, new Map());
        const m = counts.get(prev);
        m.set(next, (m.get(next) || 0) + 1);
      }
    }
    return counts;
  }

  function predict(counts, prevWord, topN) {
    const m = counts.get((prevWord || "").toLowerCase());
    if (!m) return [];
    const total = Array.from(m.values()).reduce((a, b) => a + b, 0);
    return Array.from(m.entries())
      .map(([word, count]) => ({ word, count, prob: count / total }))
      .sort((a, b) => b.count - a.count)
      .slice(0, topN || 5);
  }

  return { build, predict };
})();
