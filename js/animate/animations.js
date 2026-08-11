// =============================================================================
// animations.js
// -----------------------------------------------------------------------------
// Unified WebGL hero background animation system for GetsomeAI.
//
// Contains two shader-based animation presets:
//   • glowwave  – Animated glowing thread bundles with a 3-colour palette.
//   • helix     – Twisted-fibre rope with soft haze and noise detail.
//
// Both presets share the same WebGL canvas (#backgroundCanvas), compile/link
// pipeline, resize handler, and render loop.  Only the fragment shader source
// and the uniform-upload logic differ between presets.
//
// Public API
// ----------
//   setAnimation(name)   – Switch the active preset by name ('glowwave' | 'helix').
//                          Safe to call at any time; the previous frame loop is
//                          cancelled before the new one starts.
//
// Usage
// -----
//   <canvas id="backgroundCanvas"></canvas>
//   <script src="js/animate/animations.js"></script>
//   <script>
//     // Default preset is 'helix'. To change at runtime:
//     setAnimation('glowwave');
//   </script>
// =============================================================================


// ---------------------------------------------------------------------------
// Canvas + WebGL context setup
// ---------------------------------------------------------------------------

// Grab the shared canvas element that is overlaid on the hero section.
const canvas = document.getElementById('backgroundCanvas');

// Request a WebGL context.  antialias is off for performance; alpha is off
// because the canvas is rendered over a solid dark background.
const gl = canvas.getContext('webgl', {
  antialias: false,
  alpha: false,
  powerPreference: 'low-power',
});

// Cap DPR at 2 so ultra-high-density screens don't destroy performance.
const dpr = Math.min(window.devicePixelRatio || 1, 2);


// ---------------------------------------------------------------------------
// Shared vertex shader
// ---------------------------------------------------------------------------
// A single large triangle covers the entire clip space (-1..1 in both axes).
// The fragment shader does all the visual work per-pixel.
const VERTEX_SHADER_SRC =
  `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;


// ---------------------------------------------------------------------------
// Fragment shader – GlowWave preset
// ---------------------------------------------------------------------------
// Renders three overlapping bundles of sinusoidal glowing threads.
// Each bundle has its own rotation, curl, frequency, and gain so the
// composition feels organic rather than repetitive.
//
// Uniforms:
//   uRes    – Canvas resolution in physical pixels (vec2).
//   uTime   – Elapsed seconds since page load (float).
//   uSpeed  – Animation speed multiplier (float, default 1.0).
//   uCount  – Number of threads per bundle (float, clamped 3–14).
//   uC0     – Thread colour at the start of the palette (vec3 linear RGB).
//   uC1     – Thread colour at the midpoint of the palette (vec3).
//   uC2     – Thread colour at the end of the palette (vec3).
//   uBg     – Background/additive base colour (vec3).
const GLOWWAVE_FRAG_SRC = `precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSpeed;
uniform float uCount;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uBg;

// Pseudo-random hash used for per-frame film grain.
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Three-stop colour palette interpolated across the thread index.
vec3 palette(float t) {
  vec3 c = mix(uC0, uC1, smoothstep(0.0, 0.55, t));
  return mix(c, uC2, smoothstep(0.5, 1.0, t));
}

// One bundle of threads rendered in a rotated + curled coordinate frame.
// rot  – base rotation angle in radians.
// curl – radial curl strength (twist increases away from centre).
// freq – horizontal frequency of the sine wave.
// seed – phase offset so bundles don't align.
// gain – overall brightness of this bundle.
// s    – time * speed.
vec3 bundle(vec2 uv, float rot, float curl, float freq, float seed, float gain, float s) {
  float r = length(uv);

  // Apply rotation + radial curl to create a twisting coordinate frame.
  float a = rot + curl * r;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec2 p = R * uv;

  // Amplitude breathes slowly so threads swell and pinch over time.
  float amp = 0.22 + 0.14 * sin(s * 0.23 + seed);
  vec3 acc = vec3(0.0);

  // Accumulate each thread in the bundle (max 14 for shader loop budget).
  for (int i = 0; i < 14; i++) {
    if (float(i) >= uCount) break;
    float fi = float(i);
    float t = fi / max(uCount - 1.0, 1.0);

    // Sinusoidal thread path with a slight fan offset.
    float y = sin(p.x * freq + seed + fi * 0.4 + s * 0.32) * amp * (0.6 + 0.8 * t)
      + (t - 0.5) * 0.14;
    float m = abs(p.y - y);

    // Hot exponential core surrounded by a soft reciprocal halo.
    float line = exp(-m * 90.0) * 0.55 + 0.012 / (m + 0.012);
    acc += palette(t) * line;
  }
  return acc * gain;
}

void main() {
  // Normalise fragment coordinates to [-0.5, 0.5] with correct aspect ratio.
  vec2 uv = gl_FragCoord.xy / uRes - 0.5;
  uv.x *= uRes.x / uRes.y;
  float s = uTime * uSpeed;

  // Sum three bundles with different orientations.
  vec3 col = vec3(0.0);
  col += bundle(uv, -0.42,  0.35, 1.9, 1.7, 0.085, s);
  col += bundle(uv,  0.24, -0.50, 1.5, 4.2, 0.060, s);
  col += bundle(uv + vec2(0.15, 0.28), -0.85, 0.25, 2.3, 8.9, 0.035, s);

  // Tone-map with a simple exposure curve.
  col = 1.0 - exp(-col * 1.6);

  // Add subtle per-frame film grain to break up banding.
  float gr = hash(gl_FragCoord.xy + floor(uTime * 5.0) * vec2(13.7, 7.3));
  col *= 0.93 + 0.14 * gr;
  col += (gr - 0.5) * 0.02;

  gl_FragColor = vec4(uBg + col, 1.0);
}`;


// ---------------------------------------------------------------------------
// Fragment shader – Helix preset
// ---------------------------------------------------------------------------
// Renders a dim twisted-fibre rope stretching diagonally across the frame.
// Uses fractional Brownian motion (fBm) layered over a cylindrical surface
// to produce the fibre detail and a soft atmospheric haze around the rope.
//
// Uniforms:
//   uRes    – Canvas resolution in physical pixels (vec2).
//   uTime   – Elapsed seconds since page load (float).
//   uSpeed  – Animation speed multiplier (float, default 1.0).
//   uC0     – Single fibre colour (vec3 linear RGB).
//   uBg     – Background/additive base colour (vec3).
const HELIX_FRAG_SRC = `precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSpeed;
uniform vec3 uC0;
uniform vec3 uBg;

// Pseudo-random hash used for noise and grain.
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Bilinear value noise: smooth interpolation across a lattice of hashes.
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f); // Smoothstep-style fade.
  return mix(
    mix(hash(i),               hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Fractional Brownian Motion: 4 octaves of noise summed with halving amplitude.
// Produces the organic, cloud-like fibre texture.
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;  // Slightly off-2x scale prevents axis-aligned artefacts.
    a *= 0.5;
  }
  return v;
}

void main() {
  // Normalise to [-0.5, 0.5] with aspect correction.
  vec2 uv = gl_FragCoord.xy / uRes - 0.5;
  uv.x *= uRes.x / uRes.y;
  float s = uTime * uSpeed;

  // Tilt the coordinate frame to give the rope a diagonal trajectory.
  float ang = -0.22;
  mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 p = R * uv;
  float a = p.x; // Axis position along the rope.
  float b = p.y; // Perpendicular distance from the rope axis.

  // Cylindrical cross-section: radius breathes gently over time.
  float radius = 0.34 + 0.05 * sin(a * 2.1 + s * 0.1);
  float nb = clamp(b / radius, -1.0, 1.0); // Normalised radial offset [-1, 1].
  float surf = asin(nb);                    // Surface angle from the visible face.

  // Fibre detail: fBm over a warped domain that twists along the axis.
  float fiber = fbm(vec2(a * 3.2 - s * 0.12, (surf * 2.4 + a * 2.6 + s * 0.2) * 1.6));
  fiber = pow(fiber, 3.2); // Sharpen to concentrate bright fibres.

  // Rim brightening and body fade past the silhouette edge.
  float rim  = 1.0 - sqrt(max(0.0, 1.0 - nb * nb));
  float body = smoothstep(1.15, 0.85, abs(b / radius));
  float intensity = fiber * body * (0.55 + 0.45 * rim);

  // Soft atmospheric haze decaying exponentially away from the rope axis.
  float haze = fbm(vec2(a * 1.1 + 4.0, b * 1.8 - s * 0.06)) * exp(-abs(b) * 2.2) * 0.06;

  // Combine fibre and haze, then tone-map.
  vec3 col = uC0 * (intensity * 0.38 + haze);
  col = 1.0 - exp(-col * 1.6);

  // Film grain for texture.
  float gr = hash(gl_FragCoord.xy + floor(uTime * 5.0) * vec2(13.7, 7.3));
  col *= 0.93 + 0.14 * gr;
  col += (gr - 0.5) * 0.02;

  gl_FragColor = vec4(uBg + col, 1.0);
}`;


// ---------------------------------------------------------------------------
// Preset registry
// ---------------------------------------------------------------------------
// Each preset defines:
//   frag    – GLSL fragment shader source string.
//   uniforms(gl, locs, t) – Callback to upload per-frame uniform values.
//                           gl    = WebGL context.
//                           locs  = object of uniform locations for this preset.
//                           t     = elapsed seconds.
//   getUniformNames() – Returns an array of uniform name strings this preset needs.
const PRESETS = {

  // -- GlowWave --------------------------------------------------------------
  glowwave: {
    frag: GLOWWAVE_FRAG_SRC,

    // Which uniform names this preset uses (drives location lookup in initGL).
    getUniformNames() {
      return ['uRes', 'uTime', 'uSpeed', 'uCount', 'uC0', 'uC1', 'uC2', 'uBg'];
    },

    // Upload all uniforms for this frame.
    uniforms(gl, locs, t) {
      gl.uniform1f(locs.uTime, t);
      gl.uniform1f(locs.uSpeed, 1.0);
      gl.uniform1f(locs.uCount, 9.0);

      // Three-stop palette: magenta → off-white → violet.
      gl.uniform3f(locs.uC0, ...toRgb('#e86bd8'));
      gl.uniform3f(locs.uC1, ...toRgb('#f5f0fa'));
      gl.uniform3f(locs.uC2, ...toRgb('#8b5bd6'));

      // Dark near-black background that matches the site theme.
      gl.uniform3f(locs.uBg, 0.059, 0.063, 0.074);
    },
  },

  // -- Helix -----------------------------------------------------------------
  helix: {
    frag: HELIX_FRAG_SRC,

    getUniformNames() {
      return ['uRes', 'uTime', 'uSpeed', 'uC0', 'uBg'];
    },

    uniforms(gl, locs, t) {
      gl.uniform1f(locs.uTime, t);
      gl.uniform1f(locs.uSpeed, 1.0);

      // Muted lavender fibre colour keeps the effect subtle and elegant.
      gl.uniform3f(locs.uC0, ...toRgb('#c084fc'));

      // Same dark background as GlowWave for a seamless switch.
      gl.uniform3f(locs.uBg, 0.059, 0.063, 0.074);
    },
  },

};


// ---------------------------------------------------------------------------
// Shared WebGL utilities
// ---------------------------------------------------------------------------

// Convert a hex colour string (e.g. '#e86bd8' or '#fff') into a
// three-element array of linear RGB floats in [0, 1] suitable for WebGL.
function toRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const v = parseInt(full, 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

// Compile a GLSL shader of the given type from a source string.
// Throws a descriptive error if compilation fails.
function compileShader(type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error('Shader compile failed: ' + info);
  }
  return shader;
}

// Create and link a WebGL program from vertex and fragment shader sources.
// Returns the linked program object; throws on link failure.
function buildProgram(fragSrc) {
  const vert = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const frag = compileShader(gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Unable to create program');
  gl.attachShader(prog, vert);
  gl.attachShader(prog, frag);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error('Program link failed: ' + info);
  }
  return prog;
}


// ---------------------------------------------------------------------------
// Engine state
// ---------------------------------------------------------------------------

let activeProgram = null;  // Currently linked WebGL program.
let activePreset = null;  // Name of the active preset string.
let uniformLocs = {};    // Map of uniform name → WebGL location for active preset.
let uResLoc = null;  // Cached location of uRes (set on every resize).
let rafId = null;  // requestAnimationFrame handle (for cancellation).
const startTime = performance.now();

// Full-screen triangle geometry – shared across presets, uploaded once.
let geometryReady = false;


// ---------------------------------------------------------------------------
// Geometry initialisation (called once)
// ---------------------------------------------------------------------------
// Uploads a single large triangle that covers all of clip space.
// The vertex shader passes it straight through; no transforms needed.
function initGeometry() {
  if (geometryReady) return;
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  // Three vertices: bottom-left, bottom-right (off-screen), top-left (off-screen).
  // Together they form a triangle that covers the entire [-1, 1] clip space.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  geometryReady = true;
}


// ---------------------------------------------------------------------------
// Resize handler
// ---------------------------------------------------------------------------
// Matches the canvas's physical pixel size to its CSS size (× DPR) and
// updates the uRes uniform so the shader knows the true resolution.
function resize() {
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (uResLoc) gl.uniform2f(uResLoc, canvas.width, canvas.height);
}


// ---------------------------------------------------------------------------
// setAnimation(name) – public API
// ---------------------------------------------------------------------------
// Switches the hero canvas to the named preset.  The previous frame loop is
// cancelled, the new shader program is compiled and linked, uniforms are
// looked up, and the render loop is restarted.
//
//   name – 'glowwave' | 'helix'  (must be a key in PRESETS)
function setAnimation(name) {
  const preset = PRESETS[name];
  if (!preset) {
    console.warn(`animations.js: unknown preset "${name}". Available: ${Object.keys(PRESETS).join(', ')}`);
    return;
  }

  // Cancel any running frame loop so we don't accumulate duplicate loops.
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  // Compile and link the new shader program for this preset.
  activeProgram = buildProgram(preset.frag);
  gl.useProgram(activeProgram);

  // (Re-)upload geometry attribute bindings for the new program.
  const aPos = gl.getAttribLocation(activeProgram, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  // Look up all uniform locations for this preset.
  uniformLocs = {};
  for (const name of preset.getUniformNames()) {
    uniformLocs[name] = gl.getUniformLocation(activeProgram, name);
  }
  uResLoc = uniformLocs['uRes'] ?? null;

  // Sync canvas size immediately so uRes is correct on the first frame.
  resize();

  activePreset = name;

  // Start the render loop.
  rafId = requestAnimationFrame(renderLoop);
}


// ---------------------------------------------------------------------------
// Render loop
// ---------------------------------------------------------------------------
// Called every frame via requestAnimationFrame.  Delegates uniform uploads
// entirely to the active preset so this function stays preset-agnostic.
function renderLoop(timeMs) {
  if (!gl || !activeProgram || !activePreset) return;

  const elapsed = (timeMs - startTime) / 1000; // Convert ms → seconds.

  // Let the preset upload its own uniforms.
  PRESETS[activePreset].uniforms(gl, uniformLocs, elapsed);

  // Draw the full-screen triangle (3 vertices, no index buffer).
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // Schedule the next frame.
  rafId = requestAnimationFrame(renderLoop);
}


// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
if (!gl) {
  // WebGL unavailable – log and leave the canvas empty (hero still renders).
  console.error('animations.js: WebGL is not supported in this browser.');
} else {
  // Upload the shared geometry once before any preset is activated.
  initGeometry();

  // Listen for CSS-driven size changes (responsive layout, orientation change).
  window.addEventListener('resize', resize);

  // Start with helix as the default animation.
  // Call setAnimation('glowwave') at any point to switch presets.
  setAnimation('glowwave');
}
