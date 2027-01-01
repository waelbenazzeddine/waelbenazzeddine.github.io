// A local, short-lived wake. Displacement and optical interference are driven
// by recent pointer segments, not by a circular image attached to the pointer.
const COUNT = 14;
const VERTEX = `attribute vec2 a; void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAGMENT = `
precision highp float;
uniform vec2 viewport;
uniform float scale;
uniform vec4 segments[${COUNT}];
uniform vec2 states[${COUNT}];
void main(){
  vec2 p=vec2(gl_FragCoord.x,viewport.y-gl_FragCoord.y)/scale;
  float density=0.;
  float phase=0.;
  float twist=0.;
  for(int i=0;i<${COUNT};i++){
    vec4 s=segments[i];
    float age=states[i].x;
    float power=states[i].y;
    if(power>.001){
      vec2 d=s.zw-s.xy;
      float len=max(length(d),.001);
      vec2 tangent=d/len;
      vec2 normal=vec2(-tangent.y,tangent.x);
      float t=clamp(dot(p-s.xy,d)/max(dot(d,d),.001),0.,1.);
      vec2 q=p-mix(s.xy,s.zw,t);
      float across=dot(q,normal);
      float along=dot(q,tangent);
      // The wake spreads sideways as its momentum dissipates.
      float width=11.+age*29.+power*9.;
      float decay=pow(max(1.-age,0.),1.8);
      float wave=sin(t*3.4+age*3.6+dot(s.xy,vec2(.014,.022)));
      float v=across+wave*(3.+age*10.);
      float envelope=exp(-pow(v/width,2.)*1.5-pow(along/(width*.72),2.)*2.);
      float w=envelope*decay*power;
      density+=w;
      phase+=w*(v/(width+3.)*5.6+age*3.5);
      twist+=w*sin(v*.14+age*5.+t*2.);
    }
  }
  float norm=max(density,.0001);
  // Narrow, curling film contours, not a broad coloured glow.
  float flow=phase/norm+twist/norm*1.2;
  float ripple=.5+.5*cos(flow*3.1+density*1.7);
  float ridge=pow(ripple,4.0);
  float edge=smoothstep(.03,.24,density)*(1.-smoothstep(4.,8.,density));
  float hue=.5+.5*sin(flow*1.7+twist/norm*1.4);
  vec3 cold=vec3(.32,.54,.70);
  vec3 warm=vec3(.66,.36,.53);
  vec3 pearl=vec3(.72,.74,.72);
  vec3 color=mix(cold,warm,hue);
  color=mix(color,pearl,ridge*.34);
  float alpha=edge*(.018+.25*ridge)*min(1.,density*.93);
  gl_FragColor=vec4(color,alpha);
}`;

type Segment = {
  x: number;
  y: number;
  x2: number;
  y2: number;
  born: number;
  power: number;
};

export function initTexture() {
  const node = document.querySelector<HTMLCanvasElement>('[data-texture]');
  if (!node) return;
  const canvas = node;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!fine.matches || reduced.matches) return;
  const context = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  });
  if (!context) return;
  const gl = context;
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vs || !fs) return;
  const program = gl.createProgram()!;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const a = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const viewportU = gl.getUniformLocation(program, 'viewport');
  const scaleU = gl.getUniformLocation(program, 'scale');
  const segmentsU = gl.getUniformLocation(program, 'segments[0]');
  const statesU = gl.getUniformLocation(program, 'states[0]');
  const segments = new Float32Array(COUNT * 4);
  const states = new Float32Array(COUNT * 2);
  const lifetime = 780;
  let trail: Segment[] = [];
  let previous: { x: number; y: number; time: number } | null = null;
  let raf = 0;
  let scale = 1;
  let drawing = false;
  const size = () => {
    scale = Math.min(
      1,
      Math.sqrt(1400000 / Math.max(1, innerWidth * innerHeight)),
    );
    canvas.width = Math.max(1, Math.round(innerWidth * scale));
    canvas.height = Math.max(1, Math.round(innerHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(viewportU, canvas.width, canvas.height);
    gl.uniform1f(scaleU, scale);
  };
  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    previous = null;
    trail = [];
    canvas.style.opacity = '0';
    if (!gl.isContextLost()) {
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    drawing = false;
  }
  function paint(now: number) {
    raf = 0;
    if (
      reduced.matches ||
      !fine.matches ||
      gl.isContextLost() ||
      document.hidden
    ) {
      reset();
      return;
    }
    trail = trail.filter((s) => now - s.born < lifetime);
    if (!trail.length) {
      reset();
      return;
    }
    states.fill(0);
    let left = innerWidth,
      top = innerHeight,
      right = 0,
      bottom = 0;
    trail.forEach((s, i) => {
      segments.set([s.x, s.y, s.x2, s.y2], i * 4);
      states.set([Math.max(0, (now - s.born) / lifetime), s.power], i * 2);
      left = Math.min(left, s.x, s.x2);
      right = Math.max(right, s.x, s.x2);
      top = Math.min(top, s.y, s.y2);
      bottom = Math.max(bottom, s.y, s.y2);
    });
    gl.uniform4fv(segmentsU, segments);
    gl.uniform2fv(statesU, states);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // Shade only the wake's bounding rectangle, even on large displays.
    const margin = 82;
    const x = Math.max(0, Math.floor((left - margin) * scale));
    const y = Math.max(0, Math.floor((innerHeight - bottom - margin) * scale));
    const r = Math.min(canvas.width, Math.ceil((right + margin) * scale));
    const t = Math.min(
      canvas.height,
      Math.ceil((innerHeight - top + margin) * scale),
    );
    if (r > x && t > y) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x, y, r - x, t - y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
      canvas.style.opacity = '1';
      drawing = true;
    }
    raf = requestAnimationFrame(paint);
  }
  size();
  document.addEventListener(
    'pointermove',
    (e) => {
      if (
        !fine.matches ||
        reduced.matches ||
        e.pointerType === 'touch' ||
        gl.isContextLost()
      )
        return;
      const now = performance.now();
      const x = e.clientX,
        y = e.clientY;
      if (!previous || now - previous.time > 150) {
        previous = { x, y, time: now };
        return;
      }
      const distance = Math.hypot(x - previous.x, y - previous.y);
      if (distance < 3) return;
      // Keep an ordinary pointer movement from painting over project media.
      const media = (e.target as Element | null)?.closest(
        '.lunar-stage, .project-media',
      );
      if (media) {
        previous = { x, y, time: now };
        return;
      }
      const reading = (e.target as Element | null)?.closest(
        'p, a, nav, button',
      );
      const power =
        Math.min(1, Math.max(0.32, distance / 24)) * (reading ? 0.55 : 1);
      // Do not connect disconnected positions after a fast jump.
      if (distance < 280) {
        trail.push({
          x: previous.x,
          y: previous.y,
          x2: x,
          y2: y,
          born: now,
          power,
        });
        if (trail.length > COUNT) trail.shift();
        if (!raf) raf = requestAnimationFrame(paint);
      }
      previous = { x, y, time: now };
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    previous = null;
  });
  window.addEventListener('resize', () => {
    reset();
    size();
  });
  window.addEventListener(
    'scroll',
    () => {
      if (drawing) reset();
      else previous = null;
    },
    { passive: true },
  );
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);
  reduced.addEventListener('change', reset);
  fine.addEventListener('change', reset);
  canvas.addEventListener('webglcontextlost', reset);
}
