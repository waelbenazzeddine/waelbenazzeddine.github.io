// Incompressible 2-D fluid on decoupled Eulerian grids: a laminar velocity/pressure
// grid advects a higher-resolution liquid thickness field. A meniscus pass extracts
// razor-thin hollow-interior liquid rims; the optical pass renders subtle,
// obliquely lit thin-film dispersion strictly behind the DOM without distorting content.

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
uniform vec2 dyeCell;
uniform sampler2D source;
uniform sampler2D velocity;
vec4 sampleField(sampler2D t,vec2 p,vec2 c){
  return texture(t,clamp(p,c*.5,1.-c*.5));
}
`;

const MAX_SPLATS = 12;

const SPLAT = `
uniform vec4 splats[${MAX_SPLATS}]; // xy in UV, zw velocity in sim cells / sec
uniform float weights[${MAX_SPLATS}];
uniform float radius;
uniform int dye;
void main(){
  vec2 c=dye==1?dyeCell:cell;
  vec4 v=sampleField(source,uv,c);
  for(int i=0;i<${MAX_SPLATS};i++){
    if(weights[i]<=0.) continue;
    vec2 delta=(uv-splats[i].xy)/cell;
    float d2=dot(delta,delta);
    float r2=radius*radius;
    float g=exp(-d2/r2)*weights[i];
    if(dye==1){
      // Single smooth liquid film thickness; interior stays calm and flat while
      // the boundary stretches into organic curved contours under laminar flow.
      v.r=max(v.r,g*.94);
    }else{
      v.xy=mix(v.xy,splats[i].zw,clamp(g*.62,0.,.84));
      // Subtle gentle shear rolls smooth organic arcs without noisy micro-eddies.
      vec2 side=vec2(-delta.y,delta.x)/max(radius,1.);
      v.xy+=side*g*min(length(splats[i].zw)*.085,13.);
    }
  }
  outColor=v;
}
`;

const ADVECT = `
uniform float dt;
uniform float damping;
uniform int isDye;
void main(){
  vec2 c=isDye==1?dyeCell:cell;
  vec2 vel=sampleField(velocity,uv,cell).xy;
  vec2 back=uv-dt*vel*cell;
  outColor=sampleField(source,back,c)*exp(-damping*dt);
}
`;

const CURL = `
void main(){
  float l=sampleField(source,uv-vec2(cell.x,0.),cell).y;
  float r=sampleField(source,uv+vec2(cell.x,0.),cell).y;
  float b=sampleField(source,uv-vec2(0.,cell.y),cell).x;
  float t=sampleField(source,uv+vec2(0.,cell.y),cell).x;
  outColor=vec4(.5*(r-l-t+b),0.,0.,1.);
}
`;

const VORTICITY = `
uniform sampler2D curl;
uniform float dt;
void main(){
  float l=abs(sampleField(curl,uv-vec2(cell.x,0.),cell).r);
  float r=abs(sampleField(curl,uv+vec2(cell.x,0.),cell).r);
  float b=abs(sampleField(curl,uv-vec2(0.,cell.y),cell).r);
  float t=abs(sampleField(curl,uv+vec2(0.,cell.y),cell).r);
  float c=sampleField(curl,uv,cell).r;
  vec2 force=.5*vec2(t-b,l-r);
  force=force/(length(force)+.0001);
  // Restrained vorticity keeps sweeping liquid arcs silky and laminar.
  vec2 v=sampleField(velocity,uv,cell).xy+force*c*8.5*dt;
  outColor=vec4(clamp(v,vec2(-210.),vec2(210.)),0.,1.);
}
`;

const DIVERGENCE = `
void main(){
  vec2 c=sampleField(source,uv,cell).xy;
  float l=uv.x<cell.x?-c.x:sampleField(source,uv-vec2(cell.x,0.),cell).x;
  float r=uv.x>1.-cell.x?-c.x:sampleField(source,uv+vec2(cell.x,0.),cell).x;
  float b=uv.y<cell.y?-c.y:sampleField(source,uv-vec2(0.,cell.y),cell).y;
  float t=uv.y>1.-cell.y?-c.y:sampleField(source,uv+vec2(0.,cell.y),cell).y;
  outColor=vec4(.5*(r-l+t-b),0.,0.,1.);
}
`;

const PRESSURE = `
uniform sampler2D divergence;
void main(){
  float l=sampleField(source,uv-vec2(cell.x,0.),cell).r;
  float r=sampleField(source,uv+vec2(cell.x,0.),cell).r;
  float b=sampleField(source,uv-vec2(0.,cell.y),cell).r;
  float t=sampleField(source,uv+vec2(0.,cell.y),cell).r;
  float d=sampleField(divergence,uv,cell).r;
  outColor=vec4((l+r+b+t-d)*.25,0.,0.,1.);
}
`;

const PROJECT = `
void main(){
  float l=sampleField(source,uv-vec2(cell.x,0.),cell).r;
  float r=sampleField(source,uv+vec2(cell.x,0.),cell).r;
  float b=sampleField(source,uv-vec2(0.,cell.y),cell).r;
  float t=sampleField(source,uv+vec2(0.,cell.y),cell).r;
  vec2 v=sampleField(velocity,uv,cell).xy-.5*vec2(r-l,t-b);
  if(uv.x<cell.x || uv.x>1.-cell.x) v.x=0.;
  if(uv.y<cell.y || uv.y>1.-cell.y) v.y=0.;
  outColor=vec4(v,0.,1.);
}
`;

// Extract smooth isotropic meniscus gradients and delicate hairline contour energy
// at high dye resolution. Interiors stay completely clear; only curved edges catch light.
const MENISCUS_FIELD = `
void main(){
  float c=sampleField(source,uv,dyeCell).r;
  float l=sampleField(source,uv-vec2(dyeCell.x,0.),dyeCell).r;
  float r=sampleField(source,uv+vec2(dyeCell.x,0.),dyeCell).r;
  float b=sampleField(source,uv-vec2(0.,dyeCell.y),dyeCell).r;
  float t=sampleField(source,uv+vec2(0.,dyeCell.y),dyeCell).r;
  float tl=sampleField(source,uv+vec2(-dyeCell.x,dyeCell.y),dyeCell).r;
  float tr=sampleField(source,uv+vec2(dyeCell.x,dyeCell.y),dyeCell).r;
  float bl=sampleField(source,uv+vec2(-dyeCell.x,-dyeCell.y),dyeCell).r;
  float br=sampleField(source,uv+vec2(dyeCell.x,-dyeCell.y),dyeCell).r;

  // Scharr 3x3 isotropic gradient — smooth continuous normals with zero grid faceting.
  float gx=(3.*tr+10.*r+3.*br-3.*tl-10.*l-3.*bl)/32.;
  float gy=(3.*tl+10.*t+3.*tr-3.*bl-10.*b-3.*br)/32.;
  float slope=length(vec2(gx,gy));

  // Primary hairline meniscus right along the liquid perimeter (~3-5 px crisp rim).
  float primaryRim=exp(-pow((c-.17)/.046,2.))*smoothstep(.003,.026,slope);
  // Subtle secondary refraction fold only where sweeping shear steepens an inner contour.
  float foldRim=exp(-pow((c-.44)/.042,2.))*smoothstep(.016,.065,slope)*.46;
  // Soft outer capillary shoulder fades organically into pure black.
  float shoulder=smoothstep(.006,.042,slope)*smoothstep(.02,.18,c)*(1.-smoothstep(.24,.56,c))*.28;

  float ridge=clamp(primaryRim*.88+foldRim+shoulder,0.,1.);
  outColor=vec4(c,gx,gy,ridge);
}
`;

// Display-resolution glass/soap-film optics: 3 hardware-linear fetches, oblique lunar
// lighting modulation, fine chromatic prism split, clear interior, restrained energy.
const OPTICS = `
uniform float fade;
uniform vec2 viewSize;

void main(){
  float border=smoothstep(0.,.038,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  vec4 f0=texture(source,uv);
  float h=f0.r;
  vec2 g=f0.gb;
  float rC=f0.a;

  if(h<.002 && rC<.002){
    outColor=vec4(0.);
    return;
  }

  float gLen=length(g);
  vec2 dir=gLen>1e-5?g/gLen:vec2(0.,1.);

  // Fine chromatic dispersion (~2.8 px) separates warm/cool meniscus lips cleanly.
  vec2 disp=dir*(2.8/viewSize);
  float rOuter=texture(source,clamp(uv+disp,vec2(0.),vec2(1.))).a;
  float rInner=texture(source,clamp(uv-disp,vec2(0.),vec2(1.))).a;

  // Isolate outer warm lip vs inner cool lip so thin-film iridescence stays luminous.
  float warmLip=clamp(rOuter-rInner*.42,0.,1.);
  float coolLip=clamp(rInner-rOuter*.42,0.,1.);
  float coreLine=pow(rC,2.0);

  // Oblique lunar lighting: the curved rim catches grazing light unevenly around the loop
  // like a real clear liquid film on black glass, never glowing uniformly like neon.
  vec3 n=normalize(vec3(-g*26.,1.));
  vec3 lKey=normalize(vec3(-.76,.50,.41));
  vec3 lFill=normalize(vec3(.68,-.44,.58));
  float keyWrap=.46+.54*clamp(dot(n,lKey)*.5+.5,0.,1.);
  float specKey=pow(max(dot(n,lKey),0.),16.);
  float specFill=pow(max(dot(n,lFill),0.),12.);
  float fresnel=pow(1.-clamp(n.z,0.,1.),2.1);

  // Thin-film interference shifts hue organically with curve orientation and film depth.
  float orient=dot(dir,normalize(vec2(-.65,.76)));
  float phase=6.2831853*(h*.88+orient*.24);
  vec3 irid=.5+.5*cos(phase+vec3(.18,2.28,4.22));

  // Luminous yet refined soap-film optical tints for deep obsidian (#030304):
  // warm amber-gold/rose-magenta on one lip, glacial cyan/cobalt-violet on the other.
  vec3 warmCol=mix(vec3(.96,.56,.22),vec3(.86,.36,.62),clamp(.42+.38*orient+irid.r*.26,0.,1.));
  vec3 coolCol=mix(vec3(.18,.70,.96),vec3(.38,.40,.94),clamp(.42-.38*orient+irid.b*.26,0.,1.));
  vec3 pearlCol=mix(vec3(.70,.84,.96),vec3(.94,.84,.76),.5+.35*orient);

  vec3 color=
    warmCol*warmLip*.96+
    coolCol*coolLip*1.02+
    pearlCol*coreLine*.22;

  // Crisp narrow pearlescent specular glisten where the curved meniscus meets moonlight.
  float glint=(specKey*.92+specFill*.50)*smoothstep(.16,.70,rC);
  color+=vec3(.94,.96,1.)*glint*.68;

  // Whisper-thin dark-glass sheen along the rim slope; interior remains purely transparent.
  float sheen=fresnel*smoothstep(.04,.22,h)*(1.-smoothstep(.26,.54,h))*.16;
  color+=mix(vec3(.18,.34,.56),vec3(.40,.22,.46),irid.b)*sheen;

  // Directional grazing modulation keeps shadowed segments whisper-subtle.
  float envelope=max(max(warmLip,coolLip),coreLine)*keyWrap;
  float alpha=clamp((envelope*.48+glint*.26+sheen*.28)*fade*border,0.,.52);

  // Premultiplied alpha: strictly transparent wherever the fluid membrane is absent.
  outColor=vec4(clamp(color,0.,1.)*alpha,alpha);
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

function createSolver(canvas: HTMLCanvasElement) {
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
    meniscus = program(MENISCUS_FIELD),
    optics = program(OPTICS);
  gl.deleteShader(vertex);

  const location = (s: Shader, name: string) => {
    if (!s.uniforms.has(name))
      s.uniforms.set(name, gl.getUniformLocation(s.program, name));
    return s.uniforms.get(name)!;
  };

  let gridW = 0,
    gridH = 0,
    dyeW = 0,
    dyeH = 0,
    viewW = 0,
    viewH = 0;
  let vel: Pair,
    dye: Pair,
    field: Target,
    press: Pair,
    cur: Target,
    div: Target;
  let targets: Target[] = [];

  function target(w: number, h: number): Target {
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // Core WebGL2 guarantees linear filtering for RGBA16F textures.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      w,
      h,
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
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

  const pair = (w: number, h: number): Pair => ({
    read: target(w, h),
    write: target(w, h),
  });
  const swap = (p: Pair) => {
    [p.read, p.write] = [p.write, p.read];
  };

  function resize() {
    viewW = Math.max(1, innerWidth);
    viewH = Math.max(1, innerHeight);
    // Compact incompressible velocity grid (~120 short side, 210 cap).
    const simScale = Math.min(
      120 / Math.min(viewW, viewH),
      210 / Math.max(viewW, viewH),
    );
    gridW = Math.max(32, Math.round(viewW * simScale));
    gridH = Math.max(32, Math.round(viewH * simScale));
    // Higher-resolution advected liquid sheet (~340 short side, 580 cap).
    const dyeScale = Math.min(
      340 / Math.min(viewW, viewH),
      580 / Math.max(viewW, viewH),
    );
    dyeW = Math.max(64, Math.round(viewW * dyeScale));
    dyeH = Math.max(64, Math.round(viewH * dyeScale));
    // Crisp display canvas bounded for consistent performance across displays.
    const dpr = Math.min(
      devicePixelRatio || 1,
      1.25,
      1440 / Math.max(viewW, 1),
    );
    canvas.width = Math.max(1, Math.round(viewW * dpr));
    canvas.height = Math.max(1, Math.round(viewH * dpr));

    for (const t of targets) {
      gl.deleteTexture(t.texture);
      gl.deleteFramebuffer(t.fbo);
    }
    targets = [];
    vel = pair(gridW, gridH);
    press = pair(gridW, gridH);
    cur = target(gridW, gridH);
    div = target(gridW, gridH);
    dye = pair(dyeW, dyeH);
    field = target(dyeW, dyeH);
  }

  type Options = {
    textures?: Record<string, Target>;
    floats?: Record<string, number>;
    ints?: Record<string, number>;
    vec2s?: Record<string, [number, number]>;
    data?: { splats: Float32Array; weights: Float32Array };
  };

  function draw(s: Shader, to: Target | null, options: Options = {}) {
    gl.useProgram(s.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, to?.width ?? canvas.width, to?.height ?? canvas.height);
    gl.uniform2f(location(s, 'cell'), 1 / gridW, 1 / gridH);
    const dyeLoc = location(s, 'dyeCell');
    if (dyeLoc) gl.uniform2f(dyeLoc, 1 / dyeW, 1 / dyeH);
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
    for (const [k, [x, y]] of Object.entries(options.vec2s ?? {}))
      gl.uniform2f(location(s, k), x, y);
    if (options.data) {
      gl.uniform4fv(location(s, 'splats[0]'), options.data.splats);
      gl.uniform1fv(location(s, 'weights[0]'), options.data.weights);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const splats = new Float32Array(MAX_SPLATS * 4),
    weights = new Float32Array(MAX_SPLATS);

  function step(dt: number, points: Point[], fade: number) {
    if (points.length) {
      weights.fill(0);
      points.slice(-MAX_SPLATS).forEach((p, i) => {
        const impulseX = Math.max(
          -185,
          Math.min(185, ((p.vx * gridW) / viewW) * 0.62),
        );
        const impulseY = Math.max(
          -185,
          Math.min(185, ((-p.vy * gridH) / viewH) * 0.62),
        );
        splats.set([p.x / viewW, 1 - p.y / viewH, impulseX, impulseY], i * 4);
        weights[i] = p.strength;
      });
      const radius = Math.max(3.2, (52 * gridH) / viewH);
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
      floats: { dt, damping: 1.45 },
      ints: { isDye: 0 },
    });
    swap(vel);

    draw(curl, cur, { textures: { source: vel.read } });
    draw(vorticity, vel.write, {
      textures: { velocity: vel.read, curl: cur },
      floats: { dt },
    });
    swap(vel);

    draw(divergence, div, { textures: { source: vel.read } });
    for (let i = 0; i < 12; i++) {
      draw(pressure, press.write, {
        textures: { source: press.read, divergence: div },
      });
      swap(press);
    }
    draw(project, vel.write, {
      textures: { source: press.read, velocity: vel.read },
    });
    swap(vel);

    // Smooth semi-Lagrangian advection on the high-res liquid sheet yields silky laminar arcs.
    draw(advect, dye.write, {
      textures: { source: dye.read, velocity: vel.read },
      floats: { dt, damping: 1.1 },
      ints: { isDye: 1 },
    });
    swap(dye);

    draw(meniscus, field, { textures: { source: dye.read } });
    draw(optics, null, {
      textures: { source: field },
      floats: { fade },
      vec2s: { viewSize: [viewW, viewH] },
    });
  }

  function clear() {
    canvas.style.opacity = '0';
    if (gl.isContextLost()) return;
    gl.clearColor(0, 0, 0, 0);
    for (const t of targets) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  resize();
  return { step, clear, resize, lost: () => gl.isContextLost() };
}

export function initTexture() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-texture]');
  if (!canvas) return;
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
  let pulse: { x: number; y: number; start: number; angle: number } | null =
    null;
  const allowed = () => fine.matches && !reduced.matches && !document.hidden;

  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    pending = [];
    pulse = null;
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
    if (elapsed < 12) {
      raf = requestAnimationFrame(frame);
      return;
    }
    if (pulse) {
      const progress = (now - pulse.start) / 240;
      if (progress >= 1) {
        pulse = null;
      } else {
        const ringCount = MAX_SPLATS;
        const baseRadius = 8 + progress * 34;
        const strength = 0.96 - progress * 0.38;
        const speed = 340 * (1 - progress * 0.25);
        for (let i = 0; i < ringCount; i++) {
          const theta =
            pulse.angle + progress * 0.55 + (i / ringCount) * Math.PI * 2;
          // Mild low-frequency modulation keeps the expanding meniscus fluid rather than mechanical.
          const r =
            baseRadius *
            (1 + 0.06 * Math.cos(theta * 2) + 0.04 * Math.sin(theta * 3));
          const c = Math.cos(theta),
            s = Math.sin(theta);
          pending.push({
            x: pulse.x + c * r,
            y: pulse.y + s * r,
            vx: (c * 0.78 - s * 0.62) * speed,
            vy: (s * 0.78 + c * 0.62) * speed,
            strength,
          });
        }
        if (pending.length > MAX_SPLATS) pending = pending.slice(-MAX_SPLATS);
        lastInput = now;
      }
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
    solver.step(dt, points, fade);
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
      // Entering either rail stops injecting new momentum without wiping
      // the active plume, so the meniscus dissolves naturally instead of vanishing abruptly.
      const docY = window.scrollY + y;
      if (docY < 80 || document.documentElement.scrollHeight - docY < 80) {
        previous = null;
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
      if (distance > Math.max(250, innerWidth * 0.3)) {
        previous = { x, y, time: now };
        return;
      }
      if (!attempted) {
        attempted = true;
        try {
          solver = createSolver(surface);
        } catch {
          solver = null;
        }
      }
      if (!solver || solver.lost()) return;
      const count = Math.min(10, Math.max(1, Math.ceil(distance / 14)));
      const speed = Math.min(1, Math.max(0.42, distance / (dt * 580)));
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

  // Clicking anywhere outside the rails and lunar stage seeds an expanding
  // radial meniscus halo using the same incompressible fluid solver.
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!allowed() || e.pointerType === 'touch' || e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest('[data-lunar]'))
        return;
      const x = e.clientX,
        y = e.clientY;
      const docY = window.scrollY + y;
      if (docY < 80 || document.documentElement.scrollHeight - docY < 80)
        return;
      if (!attempted) {
        attempted = true;
        try {
          solver = createSolver(surface);
        } catch {
          solver = null;
        }
      }
      if (!solver || solver.lost()) return;
      const now = performance.now();
      const angle = (now * 0.0017) % (Math.PI * 2);
      pulse = { x, y, start: now, angle };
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
