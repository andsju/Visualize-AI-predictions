// nlp.js — turns raw sentences into the numbers a model can learn from.
//
// This is the very first step described in prompt.md: "text is cleaned and
// converted into numbers (because computers don't 'read' words, they process
// numerical representations of them)". Here that means: lower-case the text,
// split it into word tokens, and assign each unique word an integer id.
"use strict";

var NLP = (function () {
  function tokenize(sentence) {
    // Includes å/ä/ö (and other accented Latin letters) alongside a-z so
    // non-English corpora, e.g. the Swedish one in data/sv/sentences.js,
    // tokenize correctly instead of being split mid-word.
    return sentence.toLowerCase().match(/[a-zà-öø-ÿ']+/g) || [];
  }

  // Builds the vocabulary (unique words + frequency) from a corpus of raw
  // sentences, and tokenizes every sentence at the same time.
  function buildVocab(sentences) {
    const tokenizedSentences = sentences.map(tokenize);
    const freq = new Map();
    for (const toks of tokenizedSentences) {
      for (const t of toks) freq.set(t, (freq.get(t) || 0) + 1);
    }
    // Most frequent words get the lowest ids purely so printed token ids look
    // a little more meaningful; it has no effect on training.
    const words = Array.from(freq.keys()).sort((a, b) => freq.get(b) - freq.get(a));
    const wordToIndex = new Map();
    words.forEach((w, i) => wordToIndex.set(w, i));
    return { tokenizedSentences, freq, words, wordToIndex };
  }

  return { tokenize, buildVocab };
})();
