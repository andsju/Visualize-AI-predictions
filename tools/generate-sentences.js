// Generates data/sentences.js — a corpus of simple English sentences used to
// train the in-browser toy word-embedding model (see js/embedding.js).
//
// The corpus mixes two themes on purpose:
//  1. Geography facts ("The Eiffel Tower is in Paris.") so the next-word
//     predictor demo (bigram model) can reproduce the exact example from the
//     assignment text.
//  2. Family / royalty relations (king, queen, man, woman, father, mother,
//     son, daughter, uncle, aunt, brother, sister, prince, princess) repeated
//     across many names so the skip-gram model has enough signal to learn the
//     classic word-analogy pattern (king - man + woman ≈ queen).
//
// Run with: node tools/generate-sentences.js
"use strict";

const fs = require("fs");
const path = require("path");

const out = [];

// ---------------------------------------------------------------------------
// 1) Geography sentences
// ---------------------------------------------------------------------------
const landmarks = [
  ["the Eiffel Tower", "Paris", "France"],
  ["the Louvre", "Paris", "France"],
  ["the Colosseum", "Rome", "Italy"],
  ["the Leaning Tower of Pisa", "Pisa", "Italy"],
  ["Big Ben", "London", "England"],
  ["the Tower Bridge", "London", "England"],
  ["the Statue of Liberty", "New York", "the United States"],
  ["the Golden Gate Bridge", "San Francisco", "the United States"],
  ["the Great Wall", "Beijing", "China"],
  ["the Forbidden City", "Beijing", "China"],
  ["the Sydney Opera House", "Sydney", "Australia"],
  ["the Taj Mahal", "Agra", "India"],
  ["Christ the Redeemer", "Rio de Janeiro", "Brazil"],
  ["the Brandenburg Gate", "Berlin", "Germany"],
  ["the Acropolis", "Athens", "Greece"],
  ["the Burj Khalifa", "Dubai", "the United Arab Emirates"],
  ["the Sagrada Familia", "Barcelona", "Spain"],
  ["the Red Square", "Moscow", "Russia"],
  ["the CN Tower", "Toronto", "Canada"],
  ["Christ Church Cathedral", "Dublin", "Ireland"],
];

for (const [landmark, city, country] of landmarks) {
  out.push(`${capitalize(landmark)} is in ${city}.`);
  out.push(`${capitalize(landmark)} is located in ${city}, ${country}.`);
  out.push(`People travel to ${city} to see ${landmark}.`);
  out.push(`${capitalize(landmark)} is one of the most famous landmarks in ${country}.`);
  out.push(`${city} is a famous city in ${country}.`);
  out.push(`Many tourists visit ${city} every year because of ${landmark}.`);
}

// ---------------------------------------------------------------------------
// 2) Family / royalty sentences
// ---------------------------------------------------------------------------

// Fixed, high-signal relationship facts (repeated as-is: these carry the
// core analogy signal, e.g. king:queen :: man:woman :: father:mother).
const facts = [
  "The king is a man.",
  "The queen is a woman.",
  "A king is a man who rules a kingdom.",
  "A queen is a woman who rules a kingdom.",
  "The prince is a young man.",
  "The princess is a young woman.",
  "The prince is the son of the king and the queen.",
  "The princess is the daughter of the king and the queen.",
  "A son is a boy, and a boy grows up to become a man.",
  "A daughter is a girl, and a girl grows up to become a woman.",
  "The father is a man who has a son or a daughter.",
  "The mother is a woman who has a son or a daughter.",
  "A son grows up to become a father.",
  "A daughter grows up to become a mother.",
  "The brother is a man who has a sister or a brother.",
  "The sister is a woman who has a brother or a sister.",
  "The husband is a man who is married to his wife.",
  "The wife is a woman who is married to her husband.",
  "The uncle is the brother of the father or the mother.",
  "The aunt is the sister of the father or the mother.",
  "The nephew is the son of the brother or the sister.",
  "The niece is the daughter of the brother or the sister.",
  "The grandfather is the father of the father or the mother.",
  "The grandmother is the mother of the father or the mother.",
  "The grandson is the son of the son or the daughter.",
  "The granddaughter is the daughter of the son or the daughter.",
  "The king and the queen had a son, the prince, and a daughter, the princess.",
  "When the prince grows up, he may become a king.",
  "When the princess grows up, she may become a queen.",
  "A man can be a father, a son, a brother, an uncle, or a king.",
  "A woman can be a mother, a daughter, a sister, an aunt, or a queen.",
];
out.push(...facts);

// Templated name-based sentences to add statistical weight to the relations.
const maleNames = [
  "James", "William", "Henry", "Edward", "George", "Thomas", "Charles",
  "Arthur", "Robert", "Richard", "John", "Oliver", "Noah", "Leo", "Daniel",
  "Michael", "David", "Samuel", "Peter", "Lucas",
];
const femaleNames = [
  "Mary", "Elizabeth", "Alice", "Grace", "Emma", "Charlotte", "Victoria",
  "Sophia", "Isabella", "Amelia", "Eleanor", "Clara", "Anna", "Laura",
  "Helen", "Margaret", "Rose", "Julia", "Catherine", "Emily",
];

function pick(arr, i) {
  return arr[i % arr.length];
}

for (let i = 0; i < maleNames.length; i++) {
  const man = maleNames[i];
  const woman = femaleNames[i];
  const son = pick(maleNames, i + 3);
  const daughter = pick(femaleNames, i + 3);
  const brotherOfMan = pick(maleNames, i + 1);
  const sisterOfWoman = pick(femaleNames, i + 1);

  out.push(`${man} is a man.`);
  out.push(`${woman} is a woman.`);
  out.push(`${man} is the husband of ${woman}.`);
  out.push(`${woman} is the wife of ${man}.`);
  out.push(`${man} and ${woman} are the father and the mother of ${son} and ${daughter}.`);
  out.push(`${son} is the son of ${man} and ${woman}.`);
  out.push(`${daughter} is the daughter of ${man} and ${woman}.`);
  out.push(`${man} is the father of ${son}.`);
  out.push(`${woman} is the mother of ${daughter}.`);
  out.push(`${brotherOfMan} is the brother of ${man}.`);
  out.push(`${sisterOfWoman} is the sister of ${woman}.`);
  out.push(`${man} is the uncle of ${daughter}.`);
  out.push(`${woman} is the aunt of ${son}.`);
  out.push(`${son} is the nephew of ${woman}.`);
  out.push(`${daughter} is the niece of ${man}.`);
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Shuffle deterministically (simple seeded PRNG) so themes are interleaved,
// which is closer to how a real corpus looks and avoids ordering bias.
function seededShuffle(array, seed) {
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

seededShuffle(out, 42);

const header =
  "// Auto-generated by tools/generate-sentences.js — do not edit by hand.\n" +
  "// A corpus of simple sentences used to train the toy word-embedding model.\n" +
  "// Exposed as a global so it can be loaded with a plain <script> tag and\n" +
  "// works when the app is opened directly from disk (file://), with no\n" +
  "// server or fetch() required.\n" +
  "var SENTENCES = ";

const body = JSON.stringify(out, null, 2);
const footer = ";\n";

const outPath = path.join(__dirname, "..", "data", "sentences.js");
fs.writeFileSync(outPath, header + body + footer, "utf8");

console.log(`Wrote ${out.length} sentences to ${outPath}`);
