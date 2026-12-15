// pca.js — reduces the high-dimensional word vectors down to 3 numbers
// (x, y, z) so they can be placed and moved around in the 3D canvas scene.
//
// Real embedding models (and this toy one) learn vectors with many more than
// 3 dimensions, because that extra room is what lets them capture subtle
// relationships. To actually *see* those relationships we project the
// vectors onto the 3 directions of greatest variance (the top-3 principal
// components), computed here with plain power iteration + deflation — no
// external linear-algebra library required.
"use strict";

var PCA = (function () {
  function dot(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function normalize(v) {
    const n = Math.sqrt(dot(v, v)) || 1;
    for (let i = 0; i < v.length; i++) v[i] /= n;
    return v;
  }

  function matVec(mat, v) {
    const out = new Float64Array(v.length);
    for (let i = 0; i < mat.length; i++) {
      let s = 0;
      const row = mat[i];
      for (let j = 0; j < v.length; j++) s += row[j] * v[j];
      out[i] = s;
    }
    return out;
  }

  // vectors: array of Float64Array (equal length). components: how many
  // principal axes to extract (3 for our scene).
  function project(vectors, components) {
    const n = vectors.length;
    const dim = vectors[0].length;

    const mean = new Float64Array(dim);
    for (const v of vectors) for (let d = 0; d < dim; d++) mean[d] += v[d];
    for (let d = 0; d < dim; d++) mean[d] /= n;

    const centered = vectors.map((v) => {
      const c = new Float64Array(dim);
      for (let d = 0; d < dim; d++) c[d] = v[d] - mean[d];
      return c;
    });

    // Covariance matrix (dim x dim).
    let cov = Array.from({ length: dim }, () => new Float64Array(dim));
    for (const v of centered) {
      for (let i = 0; i < dim; i++) {
        for (let j = i; j < dim; j++) {
          cov[i][j] += v[i] * v[j];
        }
      }
    }
    for (let i = 0; i < dim; i++) {
      for (let j = i; j < dim; j++) {
        cov[i][j] /= n;
        cov[j][i] = cov[i][j];
      }
    }

    const eigenvectors = [];
    for (let c = 0; c < components; c++) {
      let vec = Float64Array.from({ length: dim }, () => Math.random() - 0.5);
      normalize(vec);
      for (let iter = 0; iter < 150; iter++) {
        vec = normalize(matVec(cov, vec));
      }
      eigenvectors.push(vec);
      const eigVal = dot(matVec(cov, vec), vec);
      // Deflate so the next power-iteration finds the *next* principal axis.
      for (let i = 0; i < dim; i++) {
        for (let j = 0; j < dim; j++) {
          cov[i][j] -= eigVal * vec[i] * vec[j];
        }
      }
    }

    return centered.map((v) => eigenvectors.map((ev) => dot(v, ev)));
  }

  return { project };
})();
