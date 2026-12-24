import { BACKGROUND, GLOW, KEY, NOTE, SPARK, VERTEX } from "./shaders";

/** Floats per rectangle: x, y, width, height, r, g, b, a, then four layer-specific params. */
export const STRIDE = 12;

/** Draw order, and how far each layer's shader may paint outside its rectangle. */
const LAYERS = {
  background: { fragment: BACKGROUND, pad: 0 },
  notes: { fragment: NOTE, pad: 18 },
  keys: { fragment: KEY, pad: 0 },
  glows: { fragment: GLOW, pad: 0 },
  sparks: { fragment: SPARK, pad: 0 },
} as const;

export type LayerName = keyof typeof LAYERS;
export type Scene = Record<LayerName, number[]>;

export interface Renderer {
  draw(scene: Scene, width: number, height: number, time: number): void;
  dispose(): void;
}

/** Null when the browser has no WebGL2 or the context is lost. */
export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl || gl.isContextLost()) return null;

  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed to compile.");
    return shader;
  };

  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const layers = (Object.keys(LAYERS) as LayerName[]).map((name) => {
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    const fragment = compile(gl.FRAGMENT_SHADER, LAYERS[name].fragment);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed to link.");
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const corner = gl.getAttribLocation(program, "corner");
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    ["rect", "color", "params"].forEach((attribute, i) => {
      const at = gl.getAttribLocation(program, attribute);
      // A shader that ignores an input has it optimised away.
      if (at < 0) return;
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(at, 1);
    });
    gl.bindVertexArray(null);
    return {
      name,
      program,
      fragment,
      vao,
      instances,
      resolution: gl.getUniformLocation(program, "resolution"),
      time: gl.getUniformLocation(program, "time"),
      pad: gl.getUniformLocation(program, "pad"),
    };
  });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    draw(scene, width, height, time) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      for (const layer of layers) {
        const data = scene[layer.name];
        if (!data.length) continue;
        gl.useProgram(layer.program);
        gl.uniform2f(layer.resolution, width, height);
        gl.uniform1f(layer.time, time);
        gl.uniform1f(layer.pad, LAYERS[layer.name].pad);
        gl.bindVertexArray(layer.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, layer.instances);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / STRIDE);
      }
      gl.bindVertexArray(null);
    },
    // The context itself is kept: a canvas only ever hands out one, and React may mount the same canvas again.
    dispose() {
      for (const layer of layers) {
        gl.deleteProgram(layer.program);
        gl.deleteShader(layer.fragment);
        gl.deleteVertexArray(layer.vao);
        gl.deleteBuffer(layer.instances);
      }
      gl.deleteShader(vertex);
      gl.deleteBuffer(corners);
    },
  };
}
