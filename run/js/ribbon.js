// The route as a glowing 3D ribbon: a light curtain standing on the street plus a bright line on
// the ground, both growing to the current distance, and a glowing marker at the head.
// A MapLibre custom layer in plain WebGL (no three.js needed for one strip). It shares the map's
// depth buffer, so towers hide the curtain; a faint second pass with no depth test keeps the
// route readable behind buildings ("x-ray").

const VS = `
uniform mat4 uMatrix; uniform float uHeight, uHalfW, uZ, uMode;
attribute vec2 aPos, aNorm; attribute float aDist, aV;
varying float vDist, vV;
void main() {
  vec3 p = uMode < 0.5 ? vec3(aPos, aV * uHeight) : vec3(aPos + aNorm * (aV * 2.0 - 1.0) * uHalfW, uZ);
  vDist = aDist; vV = aV;
  gl_Position = uMatrix * vec4(p, 1.0);
}`;
const FS = `
precision highp float;
uniform float uProgress, uTotal, uAlpha, uGhost, uTrail; uniform vec3 uC0, uC1, uHot; uniform float uMode;
varying float vDist, vV;
void main() {
  vec3 col = mix(uC0, uC1, clamp(vDist / uTotal, 0.0, 1.0));
  float behind = uProgress - vDist;
  float edge = 1.0 - pow(abs(vV * 2.0 - 1.0), 4.0);
  if (behind < 0.0) {
    if (uMode < 0.5 || uGhost <= 0.0) discard;
    gl_FragColor = vec4(col, uGhost * edge * uAlpha); return;
  }
  float hot = exp(-behind / uTrail);
  col = mix(col, uHot, hot * 0.65);
  float a = uMode < 0.5 ? pow(1.0 - vV, 1.7) * (0.5 + 0.5 * hot) : edge;
  gl_FragColor = vec4(col, a * uAlpha);
}`;
const HVS = `
uniform mat4 uMatrix; uniform float uSize; attribute vec3 aPos;
void main() { gl_Position = uMatrix * vec4(aPos, 1.0); gl_PointSize = uSize; }`;
const HFS = `
precision highp float; uniform vec3 uHot, uC; uniform float uAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float core = smoothstep(0.34, 0.22, d), ring = smoothstep(0.5, 0.4, d) * smoothstep(0.3, 0.4, d), halo = exp(-d * d * 5.0) * 0.55;
  vec3 c = mix(uC, vec3(1.0), core * 0.85);
  gl_FragColor = vec4(c, max(max(core, ring * 0.9), halo) * uAlpha);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export function createRibbon() {
  let gl, prog, hprog, buf, hbuf, count = 0, loc = {}, hloc = {};
  const state = {
    track: null, progress: 0, ghost: 0, mpp: 1, head: null, headAlpha: 1, frameW: 540,
    colors: { c0: '#ffb04a', c1: '#ff4d8d', hot: '#fff1c4' }, additive: true,
  };

  function compile(src, type) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function link(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(vs, gl.VERTEX_SHADER)); gl.attachShader(p, compile(fs, gl.FRAGMENT_SHADER));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  function upload() {
    const T = state.track;
    if (!gl || !T) return;
    // Per vertex: x, y, nx, ny, dist, v  (two vertices per sample: v=0 ground/left, v=1 top/right)
    const data = new Float32Array(T.n * 2 * 6);
    for (let i = 0; i < T.n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(T.n - 1, i + 1);
      let dx = T.x[b] - T.x[a], dy = T.y[b] - T.y[a];
      const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (let v = 0; v < 2; v++) data.set([T.x[i], T.y[i], -dy, dx, T.d[i], v], (i * 2 + v) * 6);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    count = T.n * 2;
  }

  function matrix(main) {
    const { x, y, scale: s } = state.track.origin;
    const L = [s, 0, 0, 0, 0, -s, 0, 0, 0, 0, s, 0, x, y, 0, 1];
    const M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += main[k * 4 + r] * L[c * 4 + k];
      M[c * 4 + r] = v;
    }
    return M;
  }

  const layer = {
    id: 'run-ribbon', type: 'custom', renderingMode: '3d',
    onAdd(_map, g) {
      gl = g;
      prog = link(VS, FS);
      hprog = link(HVS, HFS);
      for (const n of ['uMatrix', 'uHeight', 'uHalfW', 'uZ', 'uMode', 'uProgress', 'uTotal', 'uAlpha', 'uGhost', 'uTrail', 'uC0', 'uC1', 'uHot']) loc[n] = gl.getUniformLocation(prog, n);
      for (const n of ['aPos', 'aNorm', 'aDist', 'aV']) loc[n] = gl.getAttribLocation(prog, n);
      for (const n of ['uMatrix', 'uSize', 'uHot', 'uC', 'uAlpha']) hloc[n] = gl.getUniformLocation(hprog, n);
      hloc.aPos = gl.getAttribLocation(hprog, 'aPos');
      buf = gl.createBuffer();
      hbuf = gl.createBuffer();
      upload();
    },
    render(g, args) {
      const T = state.track;
      if (!T || !count) return;
      const main = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      const M = matrix(main);
      const mpp = state.mpp;
      const c0 = hex(state.colors.c0), c1 = hex(state.colors.c1), hot = hex(state.colors.hot);

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const F = 4;
      gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(loc.aNorm); gl.vertexAttribPointer(loc.aNorm, 2, gl.FLOAT, false, 24, 2 * F);
      gl.enableVertexAttribArray(loc.aDist); gl.vertexAttribPointer(loc.aDist, 1, gl.FLOAT, false, 24, 4 * F);
      gl.enableVertexAttribArray(loc.aV); gl.vertexAttribPointer(loc.aV, 1, gl.FLOAT, false, 24, 5 * F);
      gl.uniformMatrix4fv(loc.uMatrix, false, M);
      gl.uniform1f(loc.uHeight, 34 * mpp);
      gl.uniform1f(loc.uHalfW, 3.2 * mpp);
      gl.uniform1f(loc.uZ, 0.6 * mpp);
      gl.uniform1f(loc.uProgress, state.progress);
      gl.uniform1f(loc.uTotal, T.total);
      gl.uniform1f(loc.uTrail, Math.max(60, T.total * 0.06));
      gl.uniform3fv(loc.uC0, c0); gl.uniform3fv(loc.uC1, c1); gl.uniform3fv(loc.uHot, hot);

      gl.enable(gl.BLEND);
      if (state.additive) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
      else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.enable(gl.DEPTH_TEST);

      // 1. ground line (ghost of the whole route + bright grown part), depth-tested
      gl.depthFunc(gl.LEQUAL);
      gl.uniform1f(loc.uMode, 1); gl.uniform1f(loc.uGhost, 0.5 * state.ghost); gl.uniform1f(loc.uAlpha, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      // soft glow either side of the line
      gl.uniform1f(loc.uHalfW, 12 * mpp); gl.uniform1f(loc.uAlpha, 0.28); gl.uniform1f(loc.uGhost, 0.25 * state.ghost);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      gl.uniform1f(loc.uHalfW, 3.2 * mpp);
      // 2. curtain, depth-tested
      gl.uniform1f(loc.uMode, 0); gl.uniform1f(loc.uAlpha, 0.95);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      // 3. x-ray: the parts hidden by buildings, faintly
      gl.depthFunc(gl.GREATER);
      gl.uniform1f(loc.uMode, 1); gl.uniform1f(loc.uGhost, 0.3 * state.ghost); gl.uniform1f(loc.uAlpha, 0.5);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      gl.uniform1f(loc.uMode, 0); gl.uniform1f(loc.uAlpha, 0.3);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      for (const a of [loc.aPos, loc.aNorm, loc.aDist, loc.aV]) gl.disableVertexAttribArray(a);

      // 4. head marker, always on top
      if (state.head && state.headAlpha > 0) {
        gl.disable(gl.DEPTH_TEST);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.useProgram(hprog);
        gl.bindBuffer(gl.ARRAY_BUFFER, hbuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([state.head.x, state.head.y, 2 * mpp]), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(hloc.aPos); gl.vertexAttribPointer(hloc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(hloc.uMatrix, false, M);
        const px = (gl.drawingBufferWidth / 540) * 46; // 46 ref px wide, whatever the resolution
        gl.uniform1f(hloc.uSize, Math.min(px, 255));
        gl.uniform3fv(hloc.uHot, hot);
        gl.uniform3fv(hloc.uC, mixc(c0, c1, state.progress / T.total));
        gl.uniform1f(hloc.uAlpha, state.headAlpha);
        gl.drawArrays(gl.POINTS, 0, 1);
        gl.disableVertexAttribArray(hloc.aPos);
      }
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
    },
  };

  return {
    layer,
    setTrack(T) { state.track = T; upload(); },
    set(o) { Object.assign(state, o); },
  };
}

const mixc = (a, b, u) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, u)));
