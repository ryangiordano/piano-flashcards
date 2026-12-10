import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { burstFor, createBurst, progress, ringRadius, RING_MS, RING_STAGGER_MS, stepSpark, type BurstConfig, type Spark } from "./physics";
import "./celebration.css";

export interface ParticleHandle {
  burst(x: number, y: number, combo: number): void;
}

interface Flash {
  x: number;
  y: number;
  born: number;
  config: BurstConfig;
}

const FLASH_MS = 220;
const MAX_FRAME_SEC = 0.05;

export const Particles = forwardRef<ParticleHandle>(function Particles(_, handle) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sparks = useRef<Spark[]>([]);
  const flashes = useRef<Flash[]>([]);
  const raf = useRef(0);
  const last = useRef(0);

  const frame = (now: number) => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dt = Math.min(MAX_FRAME_SEC, (now - last.current) / 1000);
    last.current = now;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    flashes.current = flashes.current.filter((f) => now - f.born < RING_MS + (f.config.rings - 1) * RING_STAGGER_MS);
    for (const f of flashes.current) {
      for (let r = 0; r < f.config.rings; r++) {
        const start = f.born + r * RING_STAGGER_MS;
        if (now < start) continue;
        const ringT = progress(start, RING_MS, now);
        ctx.strokeStyle = `rgba(255, 247, 174, ${(1 - ringT) * 0.8})`;
        ctx.lineWidth = 4 * (1 - ringT) + 1;
        ctx.beginPath();
        ctx.arc(f.x, f.y, ringRadius(ringT, f.config.ringRadius * (1 - r * 0.22)), 0, Math.PI * 2);
        ctx.stroke();
      }
      const age = now - f.born;
      if (age < FLASH_MS) {
        const flashT = age / FLASH_MS;
        const radius = f.config.flashRadius + flashT * 40;
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, radius);
        glow.addColorStop(0, `rgba(255, 255, 255, ${1 - flashT})`);
        glow.addColorStop(1, "rgba(255, 220, 120, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    sparks.current = sparks.current.filter((p) => now - p.born < p.life);
    for (const p of sparks.current) {
      const t = progress(p.born, p.life, now);
      const px = p.x;
      const py = p.y;
      stepSpark(p, dt);
      ctx.globalAlpha = 1 - t * t;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * (1 - t * 0.6);
      ctx.beginPath();
      ctx.moveTo(px - p.vx * 0.03, py - p.vy * 0.03);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const alive = sparks.current.length > 0 || flashes.current.length > 0;
    raf.current = alive ? requestAnimationFrame(frame) : 0;
  };

  useImperativeHandle(handle, () => ({
    burst(x, y, combo) {
      const now = performance.now();
      const config = burstFor(combo);
      for (const spark of createBurst(x, y, now, config)) sparks.current.push(spark);
      flashes.current.push({ x, y, born: now, config });
      if (!raf.current) {
        last.current = now;
        raf.current = requestAnimationFrame(frame);
      }
    },
  }));

  useEffect(() => {
    const resize = () => {
      const c = canvas.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      c.width = window.innerWidth * dpr;
      c.height = window.innerHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  return <canvas ref={canvas} className="particles" />;
});
