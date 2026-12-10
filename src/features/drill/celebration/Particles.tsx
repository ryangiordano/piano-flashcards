import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import "./celebration.css";

export interface ParticleHandle {
  burst(x: number, y: number): void;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  born: number;
  life: number;
  spin: number;
  rot: number;
  star: boolean;
}

const COLORS = ["#16a34a", "#22c55e", "#facc15", "#2563eb", "#a855f7", "#f97316"];
const COUNT = 48;

export const Particles = forwardRef<ParticleHandle>(function Particles(_, handle) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const raf = useRef(0);

  const loop = () => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const now = performance.now();
    parts.current = parts.current.filter((p) => now - p.born < p.life);
    for (const p of parts.current) {
      const t = (now - p.born) / p.life;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.22;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.spin;
      ctx.save();
      ctx.globalAlpha = 1 - t * t;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const r = p.size * (1 - t * 0.5);
      if (p.star) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 ? r * 0.45 : r;
          const a = (i * Math.PI) / 5;
          ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    raf.current = parts.current.length ? requestAnimationFrame(loop) : 0;
  };

  useImperativeHandle(handle, () => ({
    burst(x, y) {
      const now = performance.now();
      for (let i = 0; i < COUNT; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 9;
        parts.current.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 2,
          size: 4 + Math.random() * 8,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          born: now,
          life: 700 + Math.random() * 600,
          spin: (Math.random() - 0.5) * 0.3,
          rot: Math.random() * Math.PI,
          star: Math.random() < 0.45,
        });
      }
      if (!raf.current) raf.current = requestAnimationFrame(loop);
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
