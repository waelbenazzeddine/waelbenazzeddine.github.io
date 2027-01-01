// Incompressible 2-D fluid on a small Eulerian grid. The velocity, pressure
// and dye are actual recurrent GPU fields, never a list of drawn trails.
// A native SVG backdrop filter refracts live DOM pixels using the same field.
const VERTEX = `#version 300 es
in vec2 a;
out vec2 uv;
void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}
`;

const HEADER = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 outColor;
uniform vec2 cell;
uniform sampler2D source;
uniform sampler2D velocity;
vec4 sampleField(sampler2D t,vec2 p){
  return texture(t,clamp(p,cell*.5,1.-cell*.5));
}
vec4 bilinear(sampler2D t,vec2 p){
  vec2 q=clamp(p,cell*.5,1.-cell*.5)/cell-.5;
  vec2 b=floor(q), f=fract(q);
  vec2 x=(b+.5)*cell;
  return mix(mix(sampleField(t,x),sampleField(t,x+vec2(cell.x,0.)),f.x),
             mix(sampleField(t,x+vec2(0.,cell.y)),sampleField(t,x+cell),f.x),f.y);
}
`;
const MAX_SPLATS = 8;
const SPLAT = `
uniform vec4 splats[${MAX_SPLATS}]; // position in UV, velocity in grid cells / second
uniform float weights[${MAX_SPLATS}];
uniform float radius;
uniform int dye;
void main(){
  vec4 v=sampleField(source,uv);
  for(int i=0;i<${MAX_SPLATS};i++){
    vec2 delta=(uv-splats[i].xy)/cell;
    float g=exp(-dot(delta,delta)/(radius*radius))*weights[i];
    if(dye==1){
      v.r=max(v.r,g*.95);
    }else{
      // Momentum is transferred to the nearby fluid continuously.
      v.xy=mix(v.xy,splats[i].zw,clamp(g*.67,0.,.85));
      // Small antisymmetric shear seeds the two vortices along a moving stroke.
      vec2 side=vec2(-delta.y,delta.x)/max(radius,1.);
      v.xy+=side*g*min(length(splats[i].zw)*.16,22.);
    }
  }
  outColor=v;
}
`;
const ADVECT = `
uniform float dt;
uniform float damping;
void main(){
  vec2 back=uv-dt*sampleField(velocity,uv).xy*cell;
  outColor=bilinear(source,back)*exp(-damping*dt);
}
`;
const CURL = `
void main(){
  float l=sampleField(source,uv-vec2(cell.x,0.)).y;
  float r=sampleField(source,uv+vec2(cell.x,0.)).y;
  float b=sampleField(source,uv-vec2(0.,cell.y)).x;
  float t=sampleField(source,uv+vec2(0.,cell.y)).x;
  outColor=vec4(.5*(r-l-t+b),0.,0.,1.);
}
`;
const VORTICITY = `
uniform sampler2D curl;
uniform float dt;
void main(){
  float l=abs(sampleField(curl,uv-vec2(cell.x,0.)).r);
  float r=abs(sampleField(curl,uv+vec2(cell.x,0.)).r);
  float b=abs(sampleField(curl,uv-vec2(0.,cell.y)).r);
  float t=abs(sampleField(curl,uv+vec2(0.,cell.y)).r);
  float c=sampleField(curl,uv).r;
  vec2 force=.5*vec2(t-b,l-r);
  force=force/(length(force)+.0001);
  // Vorticity confinement counteracts numerical diffusion of the advective step.
  vec2 v=sampleField(velocity,uv).xy+force*c*19.*dt;
  outColor=vec4(clamp(v,vec2(-220.),vec2(220.)),0.,1.);
}
`;
const DIVERGENCE = `
void main(){
  vec2 c=sampleField(source,uv).xy;
  float l=uv.x<cell.x?-c.x:sampleField(source,uv-vec2(cell.x,0.)).x;
  float r=uv.x>1.-cell.x?-c.x:sampleField(source,uv+vec2(cell.x,0.)).x;
  float b=uv.y<cell.y?-c.y:sampleField(source,uv-vec2(0.,cell.y)).y;
  float t=uv.y>1.-cell.y?-c.y:sampleField(source,uv+vec2(0.,cell.y)).y;
  outColor=vec4(.5*(r-l+t-b),0.,0.,1.);
}
`;
const PRESSURE = `
uniform sampler2D divergence;
void main(){
  float l=sampleField(source,uv-vec2(cell.x,0.)).r;
  float r=sampleField(source,uv+vec2(cell.x,0.)).r;
  float b=sampleField(source,uv-vec2(0.,cell.y)).r;
  float t=sampleField(source,uv+vec2(0.,cell.y)).r;
  float d=sampleField(divergence,uv).r;
  outColor=vec4((l+r+b+t-d)*.25,0.,0.,1.);
}
`;
const PROJECT = `
void main(){
  float l=sampleField(source,uv-vec2(cell.x,0.)).r;
  float r=sampleField(source,uv+vec2(cell.x,0.)).r;
  float b=sampleField(source,uv-vec2(0.,cell.y)).r;
  float t=sampleField(source,uv+vec2(0.,cell.y)).r;
  vec2 v=sampleField(velocity,uv).xy-.5*vec2(r-l,t-b);
  if(uv.x<cell.x || uv.x>1.-cell.x) v.x=0.;
  if(uv.y<cell.y || uv.y>1.-cell.y) v.y=0.;
  outColor=vec4(v,0.,1.);
}
`;
const OPTICS = `
uniform float fade;
uniform int mapOnly;
void main(){
  float d=max(0.,bilinear(source,uv).r);
  vec2 off=cell*1.5;
  float l=bilinear(source,uv-vec2(off.x,0.)).r;
  float r=bilinear(source,uv+vec2(off.x,0.)).r;
  float b=bilinear(source,uv-vec2(0.,off.y)).r;
  float t=bilinear(source,uv+vec2(0.,off.y)).r;
  vec2 g=.5*vec2(r-l,t-b);
  vec2 v=bilinear(velocity,uv).xy;
  float border=smoothstep(0.,.035,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  float mask=smoothstep(.008,.20,d)*fade*border;
  vec2 shift=clamp(g*1.65+v*.0039,vec2(-.43),vec2(.43))*mask;
  if(mapOnly==1){
    // SVG's coordinate system grows downwards; the fluid grid grows upwards.
    // 128 is the exactly quantized neutral baseline of this 8-bit map.
    outColor=vec4(vec2(128./255.)+vec2(shift.x,-shift.y),.5,1.);
    return;
  }
  // The actual refraction comes from the backdrop. This layer only adds
  // a restrained thin-film reflection on wave slopes, not a coloured blob.
  float slope=length(g);
  float edge=smoothstep(.014,.22,slope)*smoothstep(.012,.13,d)*fade*border;
  vec3 n=normalize(vec3(-g*7.5,1.));
  float facing=clamp(dot(n,normalize(vec3(-.65,.42,.71))),0.,1.);
  float spec=pow(facing,4.);
  float optical=6.2831853*(d*1.5+dot(n.xy,vec2(.37,.23)));
  vec3 spectrum=.5+.5*cos(optical+vec3(0.,2.0944,4.1888));
  vec3 color=mix(vec3(.50,.57,.60),.18+.65*spectrum,.58);
  color=mix(color,vec3(.77,.78,.79),spec*.26);
  float alpha=clamp(edge*(.11+.22*spec),0.,.25);
  // Premultiplied and explicitly transparent where the fluid is absent.
  outColor=vec4(color*alpha,alpha);
}
`;

type Target = {
  texture: WebGLTexture;
  fbo: WebGLFramebuffer;
  width: number;
  height: number;
};
type Pair = { read: Target; write: Target };
type Shader = {
  program: WebGLProgram;
  uniforms: Map<string, WebGLUniformLocation | null>;
};
type Point = { x: number; y: number; vx: number; vy: number; strength: number };

function createSolver(
  canvas: HTMLCanvasElement,
  refraction: HTMLElement,
  mapNode: SVGFEImageElement,
  filter: SVGFilterElement,
) {
  const ctx = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  });
  if (!ctx || !ctx.getExtension('EXT_color_buffer_float')) return null;
  const gl = ctx;
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.DITHER);
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const compile = (type: number, body: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, body);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(message ?? 'Fluid shader compilation failed');
    }
    return sh;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  function program(body: string): Shader {
    const p = gl.createProgram()!;
    const frag = compile(gl.FRAGMENT_SHADER, HEADER + body);
    gl.attachShader(p, vertex);
    gl.attachShader(p, frag);
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? 'Fluid linking failed');
    return { program: p, uniforms: new Map() };
  }
  const splat = program(SPLAT),
    advect = program(ADVECT),
    curl = program(CURL),
    vorticity = program(VORTICITY),
    divergence = program(DIVERGENCE),
    pressure = program(PRESSURE),
    project = program(PROJECT),
    optics = program(OPTICS);
  gl.deleteShader(vertex);
  const location = (s: Shader, name: string) => {
    if (!s.uniforms.has(name))
      s.uniforms.set(name, gl.getUniformLocation(s.program, name));
    return s.uniforms.get(name)!;
  };
  let gridW = 0,
    gridH = 0,
    viewW = 0,
    viewH = 0;
  let vel: Pair,
    dye: Pair,
    press: Pair,
    cur: Target,
    div: Target,
    displacement: Target;
  let targets: Target[] = [];
  let mapCanvas = document.createElement('canvas');
  const mapCtx = mapCanvas.getContext('2d', { alpha: false });
  const supportsRefraction =
    !!mapCtx &&
    (CSS.supports('backdrop-filter', 'url(#fluid-refraction)') ||
      CSS.supports('-webkit-backdrop-filter', 'url(#fluid-refraction)'));
  let raw: Uint8Array;
  let lastMap = 0;
  // Asynchronous pixel-pack readback: don't synchronously stall the GPU to
  // turn the small simulation field into the native backdrop's map.
  const packBuffer = gl.createBuffer()!;
  let fence: WebGLSync | null = null;
  function cancelReadback() {
    if (fence) gl.deleteSync(fence);
    fence = null;
  }
  function target(w: number, h: number, byte = false): Target {
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      byte ? gl.RGBA8 : gl.RGBA16F,
      w,
      h,
      0,
      gl.RGBA,
      byte ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT,
      null,
    );
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error('Unsupported fluid framebuffer');
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const result = { texture, fbo, width: w, height: h };
    targets.push(result);
    return result;
  }
  const pair = (): Pair => ({
    read: target(gridW, gridH),
    write: target(gridW, gridH),
  });
  const swap = (p: Pair) => {
    [p.read, p.write] = [p.write, p.read];
  };
  function resize() {
    viewW = Math.max(1, innerWidth);
    viewH = Math.max(1, innerHeight);
    const gridScale = Math.min(
      96 / Math.min(viewW, viewH),
      180 / Math.max(viewW, viewH),
    );
    gridW = Math.max(24, Math.round(viewW * gridScale));
    gridH = Math.max(24, Math.round(viewH * gridScale));
    // Optical slopes are smooth at the grid scale; supersample the grid, not the screen.
    canvas.width = gridW * 3;
    canvas.height = gridH * 3;
    for (const t of targets) {
      gl.deleteTexture(t.texture);
      gl.deleteFramebuffer(t.fbo);
    }
    targets = [];
    vel = pair();
    dye = pair();
    press = pair();
    cur = target(gridW, gridH);
    div = target(gridW, gridH);
    displacement = target(gridW, gridH, true);
    mapCanvas.width = gridW;
    mapCanvas.height = gridH;
    cancelReadback();
    raw = new Uint8Array(gridW * gridH * 4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, packBuffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, raw.byteLength, gl.STREAM_READ);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);

    lastMap = 0;
  }
  type Options = {
    textures?: Record<string, Target>;
    floats?: Record<string, number>;
    ints?: Record<string, number>;
    data?: { splats: Float32Array; weights: Float32Array };
  };
  function draw(s: Shader, to: Target | null, options: Options = {}) {
    gl.useProgram(s.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, to?.width ?? canvas.width, to?.height ?? canvas.height);
    gl.uniform2f(location(s, 'cell'), 1 / gridW, 1 / gridH);
    let unit = 0;
    for (const [name, t] of Object.entries(options.textures ?? {})) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t.texture);
      gl.uniform1i(location(s, name), unit++);
    }
    for (const [k, v] of Object.entries(options.floats ?? {}))
      gl.uniform1f(location(s, k), v);
    for (const [k, v] of Object.entries(options.ints ?? {}))
      gl.uniform1i(location(s, k), v);
    if (options.data) {
      gl.uniform4fv(location(s, 'splats[0]'), options.data.splats);
      gl.uniform1fv(location(s, 'weights[0]'), options.data.weights);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function publishMap() {
    if (!fence) return;
    const status = gl.clientWaitSync(fence, 0, 0);
    if (status === gl.TIMEOUT_EXPIRED) return;
    if (status === gl.WAIT_FAILED) {
      cancelReadback();
      return;
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, packBuffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, raw);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    cancelReadback();
    // Crop to the non-neutral map, with a generous neutral margin. The
    // backdrop never processes a full 4K viewport for a small local wake.
    let minX = gridW,
      minY = gridH,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const i = (y * gridW + x) * 4;
        if (Math.abs(raw[i] - 128) > 1 || Math.abs(raw[i + 1] - 128) > 1) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (maxX < 0) {
      refraction.removeAttribute('data-active');
    } else {
      const pad = 5;
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(gridW - 1, maxX + pad);
      maxY = Math.min(gridH - 1, maxY + pad);
      const w = maxX - minX + 1,
        h = maxY - minY + 1;
      if (mapCanvas.width !== w || mapCanvas.height !== h) {
        mapCanvas.width = w;
        mapCanvas.height = h;
      }
      const pixels = mapCtx!.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const offset = ((maxY - y) * gridW + minX) * 4;
        pixels.data.set(raw.subarray(offset, offset + w * 4), y * w * 4);
      }
      mapCtx!.putImageData(pixels, 0, 0);
      const left = (minX / gridW) * viewW,
        top = ((gridH - 1 - maxY) / gridH) * viewH;
      const width = (w / gridW) * viewW,
        height = (h / gridH) * viewH;
      Object.assign(refraction.style, {
        left: left + 'px',
        top: top + 'px',
        width: width + 'px',
        height: height + 'px',
      });
      for (const el of [filter, mapNode]) {
        el.setAttribute('width', String(width));
        el.setAttribute('height', String(height));
      }
      mapNode.setAttribute('href', mapCanvas.toDataURL('image/png'));
      refraction.dataset.active = '';
    }
  }
  const splats = new Float32Array(MAX_SPLATS * 4),
    weights = new Float32Array(MAX_SPLATS);
  function step(dt: number, points: Point[], fade: number, now: number) {
    if (supportsRefraction) publishMap();
    if (points.length) {
      weights.fill(0);
      points.slice(-MAX_SPLATS).forEach((p, i) => {
        const impulseX = Math.max(
          -195,
          Math.min(195, ((p.vx * gridW) / viewW) * 0.65),
        );
        const impulseY = Math.max(
          -195,
          Math.min(195, ((-p.vy * gridH) / viewH) * 0.65),
        );
        splats.set([p.x / viewW, 1 - p.y / viewH, impulseX, impulseY], i * 4);
        weights[i] = p.strength;
      });
      const radius = Math.max(2.2, (45 * gridH) / viewH);
      const opts = { floats: { radius }, data: { splats, weights } };
      draw(splat, vel.write, {
        ...opts,
        textures: { source: vel.read },
        ints: { dye: 0 },
      });
      swap(vel);
      draw(splat, dye.write, {
        ...opts,
        textures: { source: dye.read },
        ints: { dye: 1 },
      });
      swap(dye);
    }
    draw(advect, vel.write, {
      textures: { source: vel.read, velocity: vel.read },
      floats: { dt, damping: 1.75 },
    });
    swap(vel);
    draw(curl, cur, { textures: { source: vel.read } });
    draw(vorticity, vel.write, {
      textures: { velocity: vel.read, curl: cur },
      floats: { dt },
    });
    swap(vel);
    draw(divergence, div, { textures: { source: vel.read } });
    // A pressure projection makes the advecting field approximately divergence-free.
    // Warm start from the previous pressure; 10 Jacobi iterations on the small grid.
    for (let i = 0; i < 10; i++) {
      draw(pressure, press.write, {
        textures: { source: press.read, divergence: div },
      });
      swap(press);
    }
    draw(project, vel.write, {
      textures: { source: press.read, velocity: vel.read },
    });
    swap(vel);
    draw(advect, dye.write, {
      textures: { source: dye.read, velocity: vel.read },
      floats: { dt, damping: 1.35 },
    });
    swap(dye);
    const inputs = {
      textures: { source: dye.read, velocity: vel.read },
      floats: { fade },
    };
    // Complete frame, neutral/transparent outside the fluid. Never use a scissor
    // rectangle or leave undefined colour channels for transparent pixels.
    draw(optics, null, { ...inputs, ints: { mapOnly: 0 } });
    if (supportsRefraction && !fence && now - lastMap >= 45) {
      draw(optics, displacement, { ...inputs, ints: { mapOnly: 1 } });
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, packBuffer);
      gl.readPixels(0, 0, gridW, gridH, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      lastMap = now;
    }
  }
  function clear() {
    refraction.removeAttribute('data-active');
    canvas.style.opacity = '0';
    if (gl.isContextLost()) return;
    cancelReadback();
    gl.clearColor(0, 0, 0, 0);
    for (const t of targets) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
    lastMap = 0;
  }
  resize();
  return { step, clear, resize, lost: () => gl.isContextLost() };
}

export function initTexture() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-texture]');
  const refraction = document.querySelector<HTMLElement>('[data-refraction]');
  const mapNode = document.querySelector<SVGFEImageElement>('[data-fluid-map]');
  const filter = document.querySelector<SVGFilterElement>('#fluid-refraction');
  if (!canvas || !refraction || !mapNode || !filter) return;
  const surface = canvas;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let solver: ReturnType<typeof createSolver> = null;
  let attempted = false,
    raf = 0,
    last = 0,
    lastInput = 0;
  let previous: { x: number; y: number; time: number } | null = null;
  let pending: Point[] = [];
  const allowed = () => fine.matches && !reduced.matches && !document.hidden;
  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    pending = [];
    previous = null;
    solver?.clear();
  }
  function frame(now: number) {
    raf = 0;
    if (!solver || solver.lost() || !allowed()) {
      reset();
      return;
    }
    const elapsed = now - last;
    // Do not run costly GPU passes at 144/240 Hz.
    if (elapsed < 12) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const idle = now - lastInput;
    if (idle > 2000) {
      reset();
      return;
    }
    const dt = Math.max(0.008, Math.min(0.035, elapsed / 1000));
    last = now;
    const t = Math.max(0, Math.min(1, (idle - 650) / 1350));
    const fade = 1 - t * t * (3 - 2 * t);
    const points = pending;
    pending = [];
    solver.step(dt, points, fade, now);
    surface.style.opacity = '1';
    raf = requestAnimationFrame(frame);
  }
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!allowed() || e.pointerType === 'touch') return;
      const now = performance.now(),
        x = e.clientX,
        y = e.clientY;
      // The top and bottom rails have their own distinct interaction.
      // Entering either rail clears the lens and never injects momentum.
      const docY = window.scrollY + y;
      if (docY < 64 || document.documentElement.scrollHeight - docY < 64) {
        if (raf) reset();
        else previous = null;
        return;
      }
      if (!previous || now - previous.time > 500) {
        previous = { x, y, time: now };
        return;
      }
      const dx = x - previous.x,
        dy = y - previous.y,
        distance = Math.hypot(dx, dy);
      if (distance < 2) return;
      const dt = Math.max(10, now - previous.time) / 1000;
      // Do not fill the whole viewport when the pointer first appears,
      // teleports between windows or is repositioned by the browser.
      if (distance > Math.max(250, innerWidth * 0.3)) {
        previous = { x, y, time: now };
        return;
      }
      if (!attempted) {
        attempted = true;
        try {
          solver = createSolver(surface, refraction, mapNode, filter);
        } catch {
          solver = null;
        }
      }
      if (!solver || solver.lost()) return;
      // Multiple interpolated impulses fill the space between sparse browser events.
      const count = Math.min(6, Math.max(1, Math.ceil(distance / 19)));
      const speed = Math.min(1, Math.max(0.32, distance / (dt * 650)));
      for (let i = 1; i <= count; i++) {
        pending.push({
          x: previous.x + (dx * i) / count,
          y: previous.y + (dy * i) / count,
          vx: dx / dt,
          vy: dy / dt,
          strength: speed,
        });
      }
      if (pending.length > MAX_SPLATS) pending = pending.slice(-MAX_SPLATS);
      previous = { x, y, time: now };
      lastInput = now;
      if (!raf) {
        last = now - 16;
        raf = requestAnimationFrame(frame);
      }
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    previous = null;
  });
  window.addEventListener('scroll', reset, { passive: true });
  window.addEventListener('resize', () => {
    reset();
    if (solver && !solver.lost()) solver.resize();
  });
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  fine.addEventListener('change', reset);
  reduced.addEventListener('change', reset);
  surface.addEventListener('webglcontextlost', reset);
}
