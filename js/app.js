// app.js — wires the corpus, the models and the 3D scene together, and
// drives the sidebar UI (Distances / Analogies / Predict / About tabs).
"use strict";

(function () {
  const COLORS = {
    neutral: "#3c5170",
    selected: "#f5a623",
    neighbor: ["#5ad1e6", "#52c2da", "#4fb1cd", "#4ba0c1", "#478fb4", "#447da6"],
    analogyA: "#e65a9d",
    analogyB: "#f5a623",
    analogyC: "#5ad1e6",
    analogyD: "#52d17a",
    predictSource: "#5ad1e6",
    predictTop: "#f5c242",
    predictOther: ["#f0a623", "#d98f3a", "#c2804a", "#a86f52"],
  };

  const els = {
    loadingOverlay: document.getElementById("loading-overlay"),
    loadingBar: document.getElementById("loading-bar"),
    loadingStatus: document.getElementById("loading-status"),
    loadingSentenceCount: document.getElementById("loading-sentence-count"),
    aboutSentenceCount: document.getElementById("about-sentence-count"),
    scene: document.getElementById("scene"),
    btnToggleRotate: document.getElementById("btn-toggle-rotate"),
    btnResetCamera: document.getElementById("btn-reset-camera"),
    exploreSelect: document.getElementById("explore-select"),
    exploreGo: document.getElementById("explore-go"),
    exploreResults: document.getElementById("explore-results"),
    analogyA: document.getElementById("analogy-a"),
    analogyB: document.getElementById("analogy-b"),
    analogyC: document.getElementById("analogy-c"),
    analogyGo: document.getElementById("analogy-go"),
    analogyResults: document.getElementById("analogy-results"),
    analogyPresets: document.getElementById("analogy-presets"),
    predictInput: document.getElementById("predict-input"),
    predictExample: document.getElementById("predict-example"),
    predictExample2: document.getElementById("predict-example2"),
    predictTokens: document.getElementById("predict-tokens"),
    predictResults: document.getElementById("predict-results"),
  };

  els.loadingSentenceCount.textContent = SENTENCES.length;
  els.aboutSentenceCount.textContent = SENTENCES.length;

  // --- language switcher -------------------------------------------------
  // SENTENCES itself comes from data/<lang>/sentences.js, picked in
  // index.html based on ?lang=; here we just reflect/update that choice.
  const langSelect = document.getElementById("lang-select");
  if (langSelect) {
    langSelect.value = typeof LANG !== "undefined" ? LANG : "en";
    const sourcePath = `data/${langSelect.value}/sentences.js`;
    const dataSourceEl = document.getElementById("data-source-path");
    const aboutDataSourceEl = document.getElementById("about-data-source-path");
    if (dataSourceEl) dataSourceEl.textContent = sourcePath;
    if (aboutDataSourceEl) aboutDataSourceEl.textContent = sourcePath;
    langSelect.addEventListener("change", () => {
      const params = new URLSearchParams(location.search);
      params.set("lang", langSelect.value);
      location.search = params.toString();
    });
  }

  // --- tabs ----------------------------------------------------------
  // Only one tab's visualization should drive the 3D scene at a time, so
  // switching tabs re-runs that tab's own render step.
  function refreshActiveTab(name) {
    if (!model) return;
    if (name === "explore") showNearest(els.exploreSelect.value);
    else if (name === "analogy") runAnalogy();
    else if (name === "predict") updatePrediction();
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
      refreshActiveTab(btn.dataset.tab);
    });
  });
  function activateTab(name) {
    document.querySelector(`.tab-btn[data-tab="${name}"]`).click();
  }

  // --- build vocabulary ------------------------------------------------
  const vocab = NLP.buildVocab(SENTENCES);
  const bigramCounts = Bigram.build(vocab.tokenizedSentences);
  const sortedWords = [...vocab.words].sort();

  function fillSelect(select, selected) {
    select.innerHTML = "";
    for (const w of sortedWords) {
      const opt = document.createElement("option");
      opt.value = w;
      opt.textContent = w;
      if (w === selected) opt.selected = true;
      select.appendChild(opt);
    }
  }
  fillSelect(els.exploreSelect, "king");
  fillSelect(els.analogyA, "man");
  fillSelect(els.analogyB, "woman");
  fillSelect(els.analogyC, "king");

  // --- train the embedding model, one epoch per animation frame --------
  const trainer = Embedding.createTrainer(vocab, {
    dim: 16,
    window: 2,
    epochs: 70,
    initialLr: 0.06,
    negatives: 6,
    seed: 7,
  });

  function trainStep() {
    const more = trainer.stepEpoch();
    const pct = Math.round(trainer.progress() * 100);
    els.loadingBar.style.width = pct + "%";
    els.loadingStatus.textContent = `Epoch ${Math.round(trainer.progress() * trainer.totalEpochs)} / ${trainer.totalEpochs}`;
    if (more) {
      setTimeout(trainStep, 0);
    } else {
      finishTraining(trainer.getModel());
    }
  }
  setTimeout(trainStep, 30);

  // --- app state ---------------------------------------------------------
  let model = null;
  let renderer = null;
  let positions = new Map(); // word -> [x,y,z] normalized to roughly [-1,1]

  function finishTraining(trainedModel) {
    model = trainedModel;

    const projected = PCA.project(model.vectors, 3);
    let maxAbs = 1e-6;
    for (const p of projected) for (const v of p) maxAbs = Math.max(maxAbs, Math.abs(v));
    model.words.forEach((w, i) => {
      positions.set(w, projected[i].map((v) => (v / maxAbs) * 0.9));
    });

    renderer = new Renderer3D(els.scene, { onPick: onPointPicked });
    renderAllNeutral();

    els.loadingOverlay.classList.add("hidden");

    showNearest("king");
  }

  function basePoints() {
    return model.words.map((w) => {
      const [x, y, z] = positions.get(w);
      return { id: w, word: w, x, y, z, color: COLORS.neutral, size: 0.028, showLabel: false };
    });
  }

  function renderAllNeutral() {
    renderer.setPoints(basePoints());
    renderer.setLines([]);
  }

  function onPointPicked(word) {
    if (!word) return;
    els.exploreSelect.value = word;
    activateTab("explore");
  }

  // --- Distances tab ----------------------------------------------------
  function showNearest(word) {
    if (!model || !model.wordToIndex.has(word)) return;
    const topN = 8;
    const neighbors = Embedding.nearest(model, word, topN);

    const pts = basePoints();
    const byWord = new Map(pts.map((p) => [p.word, p]));
    const selectedPt = byWord.get(word);
    selectedPt.color = COLORS.selected;
    selectedPt.size = 0.055;
    selectedPt.showLabel = true;
    selectedPt.labelBold = true;
    selectedPt.labelColor = COLORS.selected;

    const lines = [];
    neighbors.forEach((n, i) => {
      const pt = byWord.get(n.word);
      const color = COLORS.neighbor[i % COLORS.neighbor.length];
      pt.color = color;
      pt.size = 0.045 - i * 0.002;
      pt.showLabel = true;
      pt.labelColor = color;
      lines.push({ from: word, to: n.word, color, width: 2 });
    });

    renderer.setPoints(pts);
    renderer.setLines(lines);

    els.exploreResults.innerHTML = "";
    const maxDist = Math.max(...neighbors.map((n) => n.distance), 0.0001);
    for (const n of neighbors) {
      const row = document.createElement("div");
      row.className = "result-row";
      const barPct = Math.max(4, 100 - (n.distance / maxDist) * 100);
      row.innerHTML = `
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between">
            <span class="word">${n.word}</span>
            <span class="metric">cos ${n.similarity.toFixed(2)} · dist ${n.distance.toFixed(2)}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${barPct}%"></div></div>
        </div>`;
      row.addEventListener("click", () => {
        els.exploreSelect.value = n.word;
        showNearest(n.word);
      });
      els.exploreResults.appendChild(row);
    }
  }

  els.exploreGo.addEventListener("click", () => showNearest(els.exploreSelect.value));

  // --- Analogies tab ------------------------------------------------------
  const presets = [
    ["man", "woman", "king"],
    ["king", "queen", "man"],
    ["father", "mother", "son"],
    ["son", "daughter", "brother"],
    ["uncle", "aunt", "king"],
    ["brother", "sister", "father"],
    ["prince", "princess", "king"],
  ];
  for (const [a, b, c] of presets) {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.textContent = `${a} : ${b} :: ${c} : ?`;
    btn.addEventListener("click", () => {
      els.analogyA.value = a;
      els.analogyB.value = b;
      els.analogyC.value = c;
      runAnalogy();
    });
    els.analogyPresets.appendChild(btn);
  }

  function runAnalogy() {
    if (!model) return;
    const a = els.analogyA.value, b = els.analogyB.value, c = els.analogyC.value;
    if (!model.wordToIndex.has(a) || !model.wordToIndex.has(b) || !model.wordToIndex.has(c)) return;
    const results = Embedding.analogy(model, a, b, c, 5);

    const pts = basePoints();
    const byWord = new Map(pts.map((p) => [p.word, p]));
    const tag = (w, color, bold) => {
      const pt = byWord.get(w);
      if (!pt) return;
      pt.color = color;
      pt.size = 0.05;
      pt.showLabel = true;
      pt.labelBold = bold;
      pt.labelColor = color;
    };
    tag(a, COLORS.analogyA, true);
    tag(b, COLORS.analogyB, true);
    tag(c, COLORS.analogyC, true);
    const lines = [{ from: a, to: b, color: COLORS.analogyA, width: 2.5, arrow: true }];
    if (results.length) {
      tag(results[0].word, COLORS.analogyD, true);
      lines.push({ from: c, to: results[0].word, color: COLORS.analogyD, width: 2.5, dashed: true, arrow: true });
    }
    renderer.setPoints(pts);
    renderer.setLines(lines);

    els.analogyResults.innerHTML = "";
    if (!results.length) {
      els.analogyResults.innerHTML = '<p class="hint">No result — try different words.</p>';
      return;
    }
    for (const r of results) {
      const row = document.createElement("div");
      row.className = "result-row";
      row.innerHTML = `<span class="word">${r.word}</span><span class="metric">cos ${r.similarity.toFixed(2)}</span>`;
      els.analogyResults.appendChild(row);
    }
  }
  els.analogyGo.addEventListener("click", runAnalogy);

  // --- Predict tab ---------------------------------------------------------
  function updatePrediction() {
    if (!model) return;
    const text = els.predictInput.value;
    const tokens = NLP.tokenize(text);

    els.predictTokens.innerHTML = "";
    for (const t of tokens) {
      const idx = vocab.wordToIndex.has(t) ? vocab.wordToIndex.get(t) : "?";
      const chip = document.createElement("span");
      chip.className = "token-chip";
      chip.textContent = t;
      const id = document.createElement("span");
      id.className = "id";
      id.textContent = "#" + idx;
      chip.appendChild(id);
      els.predictTokens.appendChild(chip);
    }

    const lastWord = tokens[tokens.length - 1];
    const predictions = lastWord ? Bigram.predict(bigramCounts, lastWord, 6) : [];

    els.predictResults.innerHTML = "";
    if (!lastWord) {
      els.predictResults.innerHTML = '<p class="hint">Start typing a sentence above.</p>';
    } else if (!predictions.length) {
      els.predictResults.innerHTML = `<p class="hint">“${lastWord}” never ends a sentence fragment in the training data, so there is no learned next word.</p>`;
    } else {
      for (const p of predictions) {
        const row = document.createElement("div");
        row.className = "result-row";
        row.innerHTML = `
          <div style="flex:1">
            <div style="display:flex;justify-content:space-between">
              <span class="word">${p.word}</span>
              <span class="metric">${Math.round(p.prob * 100)}% (${p.count}x)</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.round(p.prob * 100)}%"></div></div>
          </div>`;
        els.predictResults.appendChild(row);
      }
    }

    if (!lastWord || !positions.has(lastWord)) {
      renderAllNeutral();
      return;
    }
    const pts = basePoints();
    const byWord = new Map(pts.map((p) => [p.word, p]));
    const src = byWord.get(lastWord);
    src.color = COLORS.predictSource;
    src.size = 0.05;
    src.showLabel = true;
    src.labelBold = true;
    src.labelColor = COLORS.predictSource;

    // Visualize every predicted next word from the list (not just the top
    // one), one connection per word, up to 5 — the most likely word is
    // highlighted in a yellowish color, the rest fade into darker shades.
    const lines = [];
    const shown = predictions.filter((p) => positions.has(p.word)).slice(0, 5);
    shown.forEach((p, i) => {
      const color = i === 0 ? COLORS.predictTop : COLORS.predictOther[(i - 1) % COLORS.predictOther.length];
      const pt = byWord.get(p.word);
      pt.color = color;
      pt.size = i === 0 ? 0.05 : 0.04 - i * 0.002;
      pt.showLabel = true;
      pt.labelBold = i === 0;
      pt.labelColor = color;
      lines.push({ from: lastWord, to: p.word, color, width: i === 0 ? 2.5 : 1.5, arrow: true });
    });
    renderer.setPoints(pts);
    renderer.setLines(lines);
  }

  els.predictInput.addEventListener("input", updatePrediction);
  els.predictExample.addEventListener("click", () => {
    els.predictInput.value = "";
    activateTab("predict");
  });
  els.predictExample2.addEventListener("click", () => {
    els.predictInput.value = "The king and the queen have a";
    activateTab("predict");
  });
  els.predictInput.value = "";

  // --- scene controls ------------------------------------------------------
  let autoRotate = true;
  els.btnToggleRotate.addEventListener("click", () => {
    autoRotate = !autoRotate;
    renderer.setAutoRotate(autoRotate);
    els.btnToggleRotate.textContent = autoRotate ? "⏸ Auto-rotate" : "▶ Auto-rotate";
  });
  els.btnResetCamera.addEventListener("click", () => renderer.resetCamera());
})();
