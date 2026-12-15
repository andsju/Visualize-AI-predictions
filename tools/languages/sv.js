// Swedish sentence-generation rules for tools/generate-sentences.js.
//
// Mirrors tools/languages/en.js so the same assignment examples work in
// Swedish: geography facts ("Eiffeltornet ligger i Paris.") and family /
// royalty relations (kung, drottning, man, kvinna, far, mor, son, dotter,
// morbror/farbror, moster/faster, bror, syster, prins, prinsessa).
"use strict";

const landmarks = [
  ["Eiffeltornet", "Paris", "Frankrike"],
  ["Louvren", "Paris", "Frankrike"],
  ["Colosseum", "Rom", "Italien"],
  ["det lutande tornet i Pisa", "Pisa", "Italien"],
  ["Big Ben", "London", "England"],
  ["Tower Bridge", "London", "England"],
  ["Frihetsgudinnan", "New York", "USA"],
  ["Golden Gate-bron", "San Francisco", "USA"],
  ["Kinesiska muren", "Peking", "Kina"],
  ["Förbjudna staden", "Peking", "Kina"],
  ["Operahuset i Sydney", "Sydney", "Australien"],
  ["Taj Mahal", "Agra", "Indien"],
  ["Kristusstatyn", "Rio de Janeiro", "Brasilien"],
  ["Brandenburger Tor", "Berlin", "Tyskland"],
  ["Akropolis", "Aten", "Grekland"],
  ["Burj Khalifa", "Dubai", "Förenade Arabemiraten"],
  ["Sagrada Familia", "Barcelona", "Spanien"],
  ["Röda torget", "Moskva", "Ryssland"],
  ["CN Tower", "Toronto", "Kanada"],
  ["Christ Church-katedralen", "Dublin", "Irland"],
];

// Fixed, high-signal relationship facts (repeated as-is: these carry the
// core analogy signal, e.g. kung:drottning :: man:kvinna :: far:mor).
const familyFacts = [
  "Kungen är en man.",
  "Drottningen är en kvinna.",
  "En kung är en man som styr ett kungarike.",
  "En drottning är en kvinna som styr ett kungarike.",
  "Prinsen är en ung man.",
  "Prinsessan är en ung kvinna.",
  "Prinsen är son till kungen och drottningen.",
  "Prinsessan är dotter till kungen och drottningen.",
  "En son är en pojke, och en pojke växer upp och blir en man.",
  "En dotter är en flicka, och en flicka växer upp och blir en kvinna.",
  "Fadern är en man som har en son eller en dotter.",
  "Modern är en kvinna som har en son eller en dotter.",
  "En son växer upp och blir en far.",
  "En dotter växer upp och blir en mor.",
  "Brodern är en man som har en syster eller en bror.",
  "Systern är en kvinna som har en bror eller en syster.",
  "Maken är en man som är gift med sin fru.",
  "Frun är en kvinna som är gift med sin man.",
  "Farbrorn är brodern till fadern eller modern.",
  "Fastern är systern till fadern eller modern.",
  "Brorsonen är sonen till brodern eller systern.",
  "Brorsdottern är dottern till brodern eller systern.",
  "Farfadern är fadern till fadern eller modern.",
  "Farmodern är modern till fadern eller modern.",
  "Sonsonen är sonen till sonen eller dottern.",
  "Sondottern är dottern till sonen eller dottern.",
  "Kungen och drottningen fick en son, prinsen, och en dotter, prinsessan.",
  "När prinsen växer upp kan han bli kung.",
  "När prinsessan växer upp kan hon bli drottning.",
  "En man kan vara far, son, bror, farbror eller kung.",
  "En kvinna kan vara mor, dotter, syster, faster eller drottning.",
];

const maleNames = [
  "Erik", "Lars", "Anders", "Karl", "Johan", "Nils", "Olof",
  "Gustav", "Sven", "Per", "Gunnar", "Oskar", "Axel", "Filip", "Viktor",
  "Magnus", "Fredrik", "Henrik", "Tobias", "Emil",
];
const femaleNames = [
  "Anna", "Maria", "Karin", "Eva", "Birgitta", "Elin", "Ingrid",
  "Sofia", "Astrid", "Linnea", "Agnes", "Kerstin", "Lena", "Ulla",
  "Margareta", "Gunilla", "Hanna", "Louise", "Ebba", "Signe",
];

function pick(arr, i) {
  return arr[i % arr.length];
}

function generate() {
  const out = [];

  for (const [landmark, city, country] of landmarks) {
    out.push(`${landmark} ligger i ${city}.`);
    out.push(`${landmark} finns i ${city}, ${country}.`);
    out.push(`Turister reser till ${city} för att se ${landmark}.`);
    out.push(`${landmark} är ett av de mest kända landmärkena i ${country}.`);
    out.push(`${city} är en känd stad i ${country}.`);
    out.push(`Många turister besöker ${city} varje år på grund av ${landmark}.`);
  }

  out.push(...familyFacts);

  for (let i = 0; i < maleNames.length; i++) {
    const man = maleNames[i];
    const woman = femaleNames[i];
    const son = pick(maleNames, i + 3);
    const daughter = pick(femaleNames, i + 3);
    const brotherOfMan = pick(maleNames, i + 1);
    const sisterOfWoman = pick(femaleNames, i + 1);

    out.push(`${man} är en man.`);
    out.push(`${woman} är en kvinna.`);
    out.push(`${man} är gift med ${woman}.`);
    out.push(`${woman} är gift med ${man}.`);
    out.push(`${man} och ${woman} är far och mor till ${son} och ${daughter}.`);
    out.push(`${son} är son till ${man} och ${woman}.`);
    out.push(`${daughter} är dotter till ${man} och ${woman}.`);
    out.push(`${man} är far till ${son}.`);
    out.push(`${woman} är mor till ${daughter}.`);
    out.push(`${brotherOfMan} är bror till ${man}.`);
    out.push(`${sisterOfWoman} är syster till ${woman}.`);
    out.push(`${man} är farbror till ${daughter}.`);
    out.push(`${woman} är faster till ${son}.`);
    out.push(`${son} är brorson till ${woman}.`);
    out.push(`${daughter} är brorsdotter till ${man}.`);
  }

  return out;
}

module.exports = {
  name: "Svenska",
  code: "sv",
  generate,
};
