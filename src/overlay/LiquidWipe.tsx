// SPEC §3 L3 — 챕터 전환용 풀스크린 셰이더 커튼. 가벼운 raw WebGL (three를 하나 더 띄우지 않음)
import { useEffect, useRef } from 'react';
import { fx } from '../engine/store';
import { wipeFrag, wipeVert } from '../world/shaders/liquidWipe';

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('[wipe]', gl.getShaderInfoLog(s));
  return s;
}

export function LiquidWipe() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, wipeVert));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, wipeFrag));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const U = { res: u('uRes'), origin: u('uOrigin'), cover: u('uCover'), reveal: u('uReveal'), time: u('uTime'), tint: u('uTint') };

    let raf = 0;
    let visible = false;
    const t0 = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const w = fx.wipe;
      const active = w.cover > 0.0005 && w.reveal < 0.9995;
      if (active !== visible) {
        visible = active;
        c.style.visibility = active ? 'visible' : 'hidden';
      }
      if (!active) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const W = Math.round(window.innerWidth * dpr);
      const H = Math.round(window.innerHeight * dpr);
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
        gl.viewport(0, 0, W, H);
      }
      gl.uniform2f(U.res, W, H);
      gl.uniform2f(U.origin, w.ox, w.oy);
      gl.uniform1f(U.cover, w.cover);
      gl.uniform1f(U.reveal, w.reveal);
      gl.uniform1f(U.tint, w.tint);
      gl.uniform1f(U.time, (performance.now() - t0) / 1000);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="wipe-canvas" />;
}
