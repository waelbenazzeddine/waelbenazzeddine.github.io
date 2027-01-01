// Orthographic ray intersection with a unit sphere. Rotating 3-D normals sample
// the original spherical surface; light and projected silhouette remain fixed.
const VERTEX = `attribute vec2 a; varying vec2 uv; void main(){uv=a;gl_Position=vec4(a,0.,1.);}`;
const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D surface;
uniform float yaw;
uniform float pitch;
uniform float pixels;
const float PI=3.14159265358979;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
vec2 sphereUV(vec3 p){return vec2(atan(p.z,p.x)/(2.*PI)+.5,asin(clamp(p.y,-1.,1.))/PI+.5);}
void main(){
  vec2 q=uv/.82;
  float r=length(q);
  float aa=1.6/max(pixels,1.);
  if(r>1.+aa){gl_FragColor=vec4(0.);return;}
  vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
  n=normalize(n);
  vec3 t=ry(yaw)*rx(pitch)*n;
  vec3 tex=texture2D(surface,sphereUV(t)).rgb;
  vec3 light=normalize(vec3(-.96,.28,-.04));
  float incidence=dot(n,light);
  float illumination=pow(max(incidence,0.),.72);
  float terrain=(tex.r-.5)*.24;
  float micro=tex.g;
  float speck=tex.b;
  // Granular silver on the sunlit surface, with a low earthshine on the far side.
  float textureTone=clamp(.27 + terrain + micro*.72, 0.,1.);
  float stipple=smoothstep(.35,.68,speck+illumination*.17);
  float softShadow=.035+.016*max(n.z,0.)+.028*tex.r;
  float brightness=softShadow+illumination*(.14+.66*textureTone)*mix(.38,1.14,stipple);
  brightness+=pow(max(0.,incidence),1.7)*.07;
  float limb=pow(1.-max(n.z,0.),7.)*(.015+.075*max(incidence,0.));
  brightness+=limb;
  vec3 tint=mix(vec3(.87,.91,.98),vec3(1.0,.987,.958),illumination*.54);
  float alpha=1.-smoothstep(1.-aa,1.+aa,r);
  gl_FragColor=vec4(clamp(tint*brightness,0.,1.),alpha);
}`;

export async function initLunar(stage: HTMLElement) {
  const canvas = stage.querySelector<HTMLCanvasElement>('canvas')!;
  const button = stage.querySelector<HTMLButtonElement>('[data-motion]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  function shader(type: number, source: string) {
    const s = gl!.createShader(type)!;
    gl!.shaderSource(s, source);
    gl!.compileShader(s);
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) {
      gl!.deleteShader(s);
      throw new Error('Lunar shader compilation failed');
    }
    return s;
  }
  const prog = gl.createProgram()!;
  const vs = shader(gl.VERTEX_SHADER, VERTEX),
    fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const a = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const yawU = gl.getUniformLocation(prog, 'yaw'),
    pitchU = gl.getUniformLocation(prog, 'pitch'),
    pixelsU = gl.getUniformLocation(prog, 'pixels');
  const img = new Image();
  img.src = '/assets/lunar-surface.webp';
  try {
    await img.decode();
  } catch {
    gl.deleteProgram(prog);
    gl.deleteBuffer(buffer);
    return;
  }
  const tex = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(prog, 'surface'), 0);
  let yaw = 0.35,
    pitch = -0.12,
    velocity = 0,
    visible = true,
    paused = false,
    lost = false,
    raf = 0,
    last = 0,
    drag: number | null = null,
    previousX = 0,
    previousY = 0,
    lastDraw = 0;
  const speed = (2 * Math.PI) / 62;
  function render(now: number) {
    if (lost || gl!.isContextLost()) return;
    gl!.uniform1f(yawU, yaw);
    gl!.uniform1f(pitchU, pitch);
    gl!.uniform1f(pixelsU, canvas.width);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    lastDraw = now;
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  function tick(now: number) {
    raf = 0;
    if (!visible || paused || reduced.matches || document.hidden || lost)
      return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (drag === null) {
      yaw = (yaw + (speed + velocity) * dt) % (Math.PI * 2);
      velocity *= Math.exp(-dt / 0.55);
    }
    // Limit expensive rasterization on very high-refresh screens.
    if (now - lastDraw >= 15) render(now);
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (raf || !visible || paused || reduced.matches || document.hidden || lost)
      return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function size() {
    const css = canvas.clientWidth;
    const dpr = Math.min(devicePixelRatio || 1, 1.6, 1000 / Math.max(1, css));
    const s = Math.max(1, Math.round(css * dpr));
    if (canvas.width !== s || canvas.height !== s) {
      canvas.width = s;
      canvas.height = s;
      gl!.viewport(0, 0, s, s);
    }
    render(performance.now());
  }
  function motion() {
    const stationary = paused || reduced.matches;
    button.hidden = reduced.matches || lost;
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute(
      'aria-label',
      stationary ? 'Resume lunar rotation' : 'Pause lunar rotation',
    );
    if (stationary) stop();
    else wake();
  }
  button.addEventListener('click', () => {
    paused = !paused;
    motion();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (reduced.matches || e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    stage.dataset.dragging = '';
    previousX = e.clientX;
    previousY = e.clientY;
    velocity = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag !== e.pointerId) return;
    const dx = e.clientX - previousX,
      dy = e.clientY - previousY;
    yaw = (yaw + dx * 0.008) % (Math.PI * 2);
    pitch = Math.max(-0.55, Math.min(0.55, pitch + dy * 0.005));
    velocity = Math.max(-0.75, Math.min(0.75, dx * 0.026));
    previousX = e.clientX;
    previousY = e.clientY;
    if (paused) render(performance.now());
  });
  function release() {
    drag = null;
    stage.removeAttribute('data-dragging');
    wake();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      size();
      wake();
    } else stop();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else wake();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      release();
      stage.removeAttribute('data-rendered');
    } else {
      size();
      stage.dataset.rendered = '';
    }
    motion();
  });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    stop();
    stage.removeAttribute('data-rendered');
    button.hidden = true;
  });
  // A lost context continues with the poster until a fresh navigation.
  window.addEventListener('pagehide', (event) => {
    stop();
    if (event.persisted) return;
    gl!.deleteTexture(tex);
    gl!.deleteBuffer(buffer);
    gl!.deleteProgram(prog);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !lost) {
      size();
      wake();
    }
  });
  size();
  if (!reduced.matches) {
    stage.dataset.rendered = '';
    button.hidden = false;
  }
  motion();
}
