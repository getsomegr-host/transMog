const canvas = document.getElementById('backgroundCanvas');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
const dpr = Math.min(window.devicePixelRatio || 1, 2);
let program;
let uRes;
let uTime;
let uSpeed;
let uCount;
let uC0;
let uC1;
let uC2;
let uBg;
let startTime = performance.now();

const vertexShaderSource = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
const fragmentShaderSource = `precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSpeed;
uniform float uCount;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uBg;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 palette(float t) {
  vec3 c = mix(uC0, uC1, smoothstep(0.0, 0.55, t));
  return mix(c, uC2, smoothstep(0.5, 1.0, t));
}

vec3 bundle(vec2 uv, float rot, float curl, float freq, float seed, float gain, float s) {
  float r = length(uv);
  float a = rot + curl * r;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec2 p = R * uv;
  float amp = 0.22 + 0.14 * sin(s * 0.23 + seed);
  vec3 acc = vec3(0.0);

  for (int i = 0; i < 14; i++) {
    if (float(i) >= uCount) break;
    float fi = float(i);
    float t = fi / max(uCount - 1.0, 1.0);
    float y = sin(p.x * freq + seed + fi * 0.4 + s * 0.32) * amp * (0.6 + 0.8 * t)
      + (t - 0.5) * 0.14;
    float m = abs(p.y - y);
    float line = exp(-m * 90.0) * 0.55 + 0.012 / (m + 0.012);
    acc += palette(t) * line;
  }
  return acc * gain;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes - 0.5;
  uv.x *= uRes.x / uRes.y;
  float s = uTime * uSpeed;
  vec3 col = vec3(0.0);
  col += bundle(uv, -0.42, 0.35, 1.9, 1.7, 0.085, s);
  col += bundle(uv, 0.24, -0.5, 1.5, 4.2, 0.06, s);
  col += bundle(uv + vec2(0.15, 0.28), -0.85, 0.25, 2.3, 8.9, 0.035, s);
  col = 1.0 - exp(-col * 1.6);
  float gr = hash(gl_FragCoord.xy + floor(uTime * 5.0) * vec2(13.7, 7.3));
  col *= 0.93 + 0.14 * gr;
  col += (gr - 0.5) * 0.02;
  gl_FragColor = vec4(uBg + col, 1.0);
}`;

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

function createProgram() {
  const vertexShader = compileShader(gl.VERTEX_SHADER, vertexShaderSource);
  const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fragmentShaderSource);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Unable to create program');
  gl.attachShader(prog, vertexShader);
  gl.attachShader(prog, fragmentShader);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error('Program link failed: ' + info);
  }
  gl.useProgram(prog);
  return prog;
}

function initGL() {
  if (!gl) return;
  program = createProgram();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  uRes = gl.getUniformLocation(program, 'uRes');
  uTime = gl.getUniformLocation(program, 'uTime');
  uSpeed = gl.getUniformLocation(program, 'uSpeed');
  uCount = gl.getUniformLocation(program, 'uCount');
  uC0 = gl.getUniformLocation(program, 'uC0');
  uC1 = gl.getUniformLocation(program, 'uC1');
  uC2 = gl.getUniformLocation(program, 'uC2');
  uBg = gl.getUniformLocation(program, 'uBg');
}

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
}

function toRgb(hex) {
  const sanitized = hex.replace('#', '');
  const full = sanitized.length === 3 ? sanitized.split('').map(ch => ch + ch).join('') : sanitized;
  const value = parseInt(full, 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function render(timeMs) {
  const timeSec = (timeMs - startTime) / 1000;
  if (!gl || !program) return;
  gl.uniform1f(uTime, timeSec);
  gl.uniform1f(uSpeed, 1.0);
  gl.uniform1f(uCount, 9.0);
  const [c0r, c0g, c0b] = toRgb('#e86bd8');
  const [c1r, c1g, c1b] = toRgb('#f5f0fa');
  const [c2r, c2g, c2b] = toRgb('#8b5bd6');
  gl.uniform3f(uC0, c0r, c0g, c0b);
  gl.uniform3f(uC1, c1r, c1g, c1b);
  gl.uniform3f(uC2, c2r, c2g, c2b);
  gl.uniform3f(uBg, 0.059, 0.063, 0.074);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(render);
}

if (!gl) {
  console.error('WebGL not supported in this browser.');
} else {
  initGL();
  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(render);
}
