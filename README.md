# Visualize-AI-predictions

## Word Prediction in 3D

An HTML5 Canvas app that visualizes, in an interactive 3D scene, how a
generative-AI next-word predictor actually works: text → tokens → numbers →
learned vectors → "what word is most likely next?".

It trains a tiny word-embedding model **in the browser, on page load**, from
the sentences in [`data/sentences.js`](data/sentences.js), then lets you fly
around the resulting 3D word space.

## Running it

No build step, no server, no dependencies. Just open [`index.html`](index.html)
directly in a browser (double-click it, or `file:///…/index.html`).

## What you can do

- **Distances** — pick any trained word and see its nearest neighbours (by
  cosine similarity / Euclidean distance), visualized as connected cubes in
  3D.
- **Analogies** — the classic embedding trick: pick A, B, C and the app
  computes `vec(B) - vec(A) + vec(C)` and finds the closest trained word
  (e.g. `man : woman :: king : ?` → `queen`). Try the family/royalty words:
  mother, father, daughter, son, king, queen, uncle, aunt, brother, sister,
  prince, princess.
- **Predict** — type a sentence; the last word is looked up in a word-frequency
  table built from the corpus to predict the next word, mirroring the
  assignment's "The Eiffel Tower is in…" example. Also shows the
  tokenize-into-numbers step directly.
- **3D scene** — drag to orbit, scroll to zoom, click any cube to select that
  word, toggle auto-rotate, reset the camera.

## How it works

1. **Tokenize** (`js/nlp.js`) — lower-case + split sentences into words, and
   assign every unique word an integer id. This is the "convert text into
   numbers" step.
2. **Learn vectors** (`js/embedding.js`) — a small skip-gram word2vec-style
   model with negative sampling, trained from scratch on every page load
   (one epoch per animation frame, so the loading bar reflects real
   progress). Words used in similar contexts end up with similar vectors.
3. **Reduce to 3D** (`js/pca.js`) — the trained vectors have more than 3
   numbers each; PCA (power iteration + deflation, no external library)
   projects them down to the 3 (x, y, z) coordinates used to place each
   word-cube in the scene.
4. **Predict** (`js/bigram.js`) — a separate, much simpler bigram
   frequency table drives the "Predict" tab, directly mirroring the
   assignment's example.
5. **Render** (`js/render3d.js`) — a dependency-free 3D renderer built on
   plain Canvas 2D (manual rotation matrices, perspective projection,
   back-to-front face sorting, mouse-driven orbit/zoom/picking). No WebGL.

## Regenerating the training data

The corpus mixes geography facts (for the "Eiffel Tower" example) and
family/royalty sentences (for analogies), generated from templates:

```
node tools/generate-sentences.js
```

This rewrites [`data/sentences.js`](data/sentences.js). Edit
[`tools/generate-sentences.js`](tools/generate-sentences.js) to add more
sentences, names, or landmarks — more (and more varied) data generally makes
the learned distances and analogies more reliable.

## Project layout

```
index.html              Page shell, sidebar tabs
css/style.css           Styling
data/sentences.js        Training corpus (generated, loaded as a <script> global)
js/nlp.js                Tokenizer + vocabulary builder
js/embedding.js           Skip-gram word2vec trainer + nearest/analogy math
js/pca.js                 PCA dimensionality reduction (N-D -> 3D)
js/bigram.js               Bigram next-word frequency model
js/render3d.js             Dependency-free 3D canvas renderer
js/app.js                   Wires everything together / UI logic
tools/generate-sentences.js Regenerates data/sentences.js
```
