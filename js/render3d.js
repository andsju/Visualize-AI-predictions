// render3d.js — a small, dependency-free 3D renderer built on the plain
// HTML5 Canvas 2D API (no WebGL). It draws every word as a literal little
// cube floating inside a wireframe "box" that represents the 3D space the
// model's numbers live in, and lets the user orbit/zoom that space with the
// mouse — this is the "move the cube of words/numbers in a 3D plane" part of
// the assignment.
"use strict";

function Renderer3D(canvas, opts) {
  opts = opts || {};
  const ctx = canvas.getContext("2d");
  const self = this;

  let width = 0, height = 0, dpr = window.devicePixelRatio || 1;
  let yaw = 0.55, pitch = -0.35, zoom = 1;
  let autoRotate = true;
  let points = []; // {id, word, x, y, z, color, size}
  let lines = []; // {from:[x,y,z] | id, to:[x,y,z] | id, color, width, dashed, arrow}
  let lastProjected = new Map(); // id -> {sx, sy, depth}

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  function rotateVec(v) {
    const x = v[0], y = v[1], z = v[2];
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    const y1 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;
    return [x1, y1, z2];
  }

  const CAM_DIST = 5;
  const BASE_SCALE_FACTOR = 0.42; // fraction of min(width,height) used as world radius

  function projectRotated(rv) {
    const baseScale = Math.min(width, height) * BASE_SCALE_FACTOR;
    const persp = CAM_DIST / (CAM_DIST - rv[2]);
    const sx = width / 2 + rv[0] * persp * baseScale * zoom;
    const sy = height / 2 - rv[1] * persp * baseScale * zoom;
    return { sx, sy, depth: rv[2], persp };
  }

  function project(worldPoint) {
    return projectRotated(rotateVec(worldPoint));
  }

  // Unit cube corners and faces (local space), used for every word marker.
  const CUBE_CORNERS = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  const CUBE_FACES = [
    { idx: [0, 1, 2, 3], normal: [0, 0, -1] },
    { idx: [5, 4, 7, 6], normal: [0, 0, 1] },
    { idx: [4, 0, 3, 7], normal: [-1, 0, 0] },
    { idx: [1, 5, 6, 2], normal: [1, 0, 0] },
    { idx: [4, 5, 1, 0], normal: [0, -1, 0] },
    { idx: [3, 2, 6, 7], normal: [0, 1, 0] },
  ];

  function hexToRgb(hex) {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function shade(color, intensity) {
    const [r, g, b] = hexToRgb(color);
    const f = 0.35 + 0.65 * intensity;
    return `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
  }

  function resolveEndpoint(e) {
    if (Array.isArray(e)) return e;
    const p = points.find((pt) => pt.id === e);
    return p ? [p.x, p.y, p.z] : null;
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    if (autoRotate && !self._dragging) yaw += 0.0025;

    // 1) Wireframe bounding cube that represents the 3D space itself.
    const boxCorners = CUBE_CORNERS.map((c) => project([c[0], c[1], c[2]]));
    const boxEdges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    ctx.save();
    ctx.strokeStyle = "rgba(130, 170, 220, 0.25)";
    ctx.lineWidth = 1;
    for (const [a, b] of boxEdges) {
      ctx.beginPath();
      ctx.moveTo(boxCorners[a].sx, boxCorners[a].sy);
      ctx.lineTo(boxCorners[b].sx, boxCorners[b].sy);
      ctx.stroke();
    }
    ctx.restore();

    // 2) Build word-cube faces (only the ones facing the camera), collect for
    //    back-to-front painter's-algorithm sorting across *all* cubes.
    const faceJobs = [];
    const projectedCenters = new Map();
    for (const p of points) {
      const centerRv = rotateVec([p.x, p.y, p.z]);
      const centerProj = projectRotated(centerRv);
      projectedCenters.set(p.id, centerProj);

      const s = p.size || 0.045;
      const worldCorners = CUBE_CORNERS.map((c) => [
        p.x + c[0] * s,
        p.y + c[1] * s,
        p.z + c[2] * s,
      ]);
      const rotatedCorners = worldCorners.map(rotateVec);
      const screenCorners = rotatedCorners.map(projectRotated);

      for (const face of CUBE_FACES) {
        const rn = rotateVec(face.normal);
        if (rn[2] <= 0.02) continue; // backface culling
        const pts = face.idx.map((i) => screenCorners[i]);
        const avgDepth = pts.reduce((a, c) => a + c.depth, 0) / pts.length;
        faceJobs.push({
          depth: avgDepth,
          pts,
          color: shade(p.color || "#5ad1e6", 0.5 + 0.5 * rn[2]),
        });
      }
    }
    faceJobs.sort((a, b) => a.depth - b.depth);
    for (const job of faceJobs) {
      ctx.beginPath();
      ctx.moveTo(job.pts[0].sx, job.pts[0].sy);
      for (let i = 1; i < job.pts.length; i++) ctx.lineTo(job.pts[i].sx, job.pts[i].sy);
      ctx.closePath();
      ctx.fillStyle = job.color;
      ctx.fill();
    }

    lastProjected = projectedCenters;

    // 3) Connector / analogy lines, drawn on top of the cubes.
    for (const line of lines) {
      const a = resolveEndpoint(line.from);
      const b = resolveEndpoint(line.to);
      if (!a || !b) continue;
      const pa = project(a);
      const pb = project(b);
      ctx.save();
      ctx.strokeStyle = line.color || "rgba(255,255,255,0.6)";
      ctx.lineWidth = line.width || 2;
      if (line.dashed) ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(pa.sx, pa.sy);
      ctx.lineTo(pb.sx, pb.sy);
      ctx.stroke();
      if (line.arrow) {
        const ang = Math.atan2(pb.sy - pa.sy, pb.sx - pa.sx);
        const size = 8;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(pb.sx, pb.sy);
        ctx.lineTo(pb.sx - size * Math.cos(ang - 0.4), pb.sy - size * Math.sin(ang - 0.4));
        ctx.lineTo(pb.sx - size * Math.cos(ang + 0.4), pb.sy - size * Math.sin(ang + 0.4));
        ctx.closePath();
        ctx.fillStyle = line.color || "rgba(255,255,255,0.6)";
        ctx.fill();
      }
      ctx.restore();
    }

    // 4) Labels, nearest (largest) drawn last so they sit above farther ones.
    const labelPts = points
      .filter((p) => p.showLabel)
      .map((p) => ({ p, proj: projectedCenters.get(p.id) }))
      .sort((a, b) => a.proj.depth - b.proj.depth);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (const { p, proj } of labelPts) {
      const fontSize = Math.max(20, Math.min(16, 11 * proj.persp));
      ctx.font = `${p.labelBold ? "bold " : ""}${fontSize}px system-ui, sans-serif`;
      const y = proj.sy - (p.size || 0.045) * 60 * proj.persp - 4;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(10, 14, 22, 0.85)";
      ctx.strokeText(p.word, proj.sx, y);
      ctx.fillStyle = p.labelColor || "#e8eef5";
      ctx.fillText(p.word, proj.sx, y);
    }

    requestAnimationFrame(render);
  }

  // --- interaction -----------------------------------------------------
  self._dragging = false;
  let lastX = 0, lastY = 0, moved = 0;

  canvas.addEventListener("pointerdown", (e) => {
    self._dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!self._dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.008;
    pitch = Math.max(-1.4, Math.min(1.4, pitch + dy * 0.008));
    lastX = e.clientX;
    lastY = e.clientY;
  });
  function endDrag(e) {
    if (self._dragging && moved < 6 && opts.onPick) {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      let best = null, bestDist = 22;
      for (const [id, proj] of lastProjected) {
        const d = Math.hypot(proj.sx - mx, proj.sy - my);
        if (d < bestDist) { bestDist = d; best = id; }
      }
      opts.onPick(best);
    }
    self._dragging = false;
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", () => { self._dragging = false; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoom = Math.max(0.4, Math.min(3, zoom * (1 - e.deltaY * 0.001)));
  }, { passive: false });

  this.setPoints = function (pts) { points = pts; };
  this.setLines = function (ls) { lines = ls; };
  this.setAutoRotate = function (v) { autoRotate = v; };
  this.resetCamera = function () { yaw = 0.55; pitch = -0.35; zoom = 1; };

  requestAnimationFrame(render);
}
