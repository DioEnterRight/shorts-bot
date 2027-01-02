// SwiftShader's sin() and cos() for the other rasterisers (prompt 1e3). Injected into the page by film_render.mjs before any
// script runs; the pack stays unedited.
// Why: the engine's noise is fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453). The factor blows the last digits of sin() up
// to the whole 0-1 range, so every rasteriser with another sin() draws another random pattern: other clouds (golden-spike
// frame 234), other reflections of them in metal, other grain in ground and foliage. The owner's look is SwiftShader's, whose sin()
// is a 5th-order polynomial. The same polynomial here gives lavapipe the same pattern.
// Source: google/swiftshader src/Pipeline/ShaderCore.cpp, Sin5 / Sin / Cos (Apache-2.0); constants as 32-bit floats there.
// Bump GLSL_ID when anything here changes: it is part of the frame cache's renderer fingerprint (pipeline/github_render.py).
(() => {
  window.__SZGLSL = 'swsin-1';
  const T = ['float', 'vec2', 'vec3', 'vec4'];
  const F = 'highp float sz_sin5(highp float x){ highp float q = x * x; return ((74.43889 * q + -41.169367) * q + 6.2823085) * x; }\n' +
    'highp float sz_sin(highp float x){ highp float a = x * -.15915494 + .25; return sz_sin5(.25 - abs(a - roundEven(a))); }\n' +
    'highp float sz_cos(highp float x){ highp float a = x * .15915494; return sz_sin5(.25 - abs(a - roundEven(a))); }\n' +
    T.slice(1).flatMap((t, i) => ['sin', 'cos'].map(f => `highp ${t} sz_${f}(highp ${t} v){ return ${t}(${['x', 'y', 'z', 'w'].slice(0, i + 2).map(c => `sz_${f}(v.${c})`).join(', ')}); }`)).join('\n') + '\n';
  // the new functions go after the last #version / #extension line that is outside any #if block (GLSL wants those first)
  window.__szSin = src => {
    if (!/^\s*#version 300 es/.test(src) || !/\b(sin|cos)\s*\(/.test(src)) return src;
    const L = src.split('\n'); let depth = 0, at = 0;
    for (let i = 0; i < L.length; i++) {
      const l = L[i].trim();
      if (/^#\s*if/.test(l)) depth++; else if (/^#\s*endif/.test(l)) depth--;
      if (depth === 0 && /^#\s*(version|extension)/.test(l)) at = i;
    }
    const body = L.slice(at + 1).join('\n').replace(/\b(sin|cos)(\s*\()/g, 'sz_$1$2');
    return L.slice(0, at + 1).join('\n') + '\n' + F + body;
  };
  for (const C of [window.WebGL2RenderingContext]) {
    if (!C) continue;
    const own = C.prototype.shaderSource;
    C.prototype.shaderSource = function (s, src) { return own.call(this, s, window.__szSin(src)); };
  }
})();
