"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface ConfettiFireOptions {
  particleCount?: number;
  spread?: number;
  origin?: { x: number; y: number };
  angle?: number;
  startVelocity?: number;
  colors?: string[];
}

export interface ConfettiRef {
  fire: (options?: ConfettiFireOptions) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
  decay: number;
  shape: "rect" | "circle";
}

const DEFAULT_COLORS = [
  "#0132CD",
  "#1D4ED8",
  "#3B82F6",
  "#93C5FD",
  "#0B0D12",
  "#DBEAFE",
];

/**
 * Lightweight, zero-dependency, CSP-safe canvas confetti celebration
 * themed to InboxHog's Monid Cobalt Clean palette.
 */
export const Confetti = React.forwardRef<
  ConfettiRef,
  React.HTMLAttributes<HTMLCanvasElement>
>(function Confetti({ className, ...props }, ref) {
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const particlesRef = React.useRef<Particle[]>([]);
  const rafRef = React.useRef<number | null>(null);

  const stopLoop = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tick = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      stopLoop();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      stopLoop();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const alive: Particle[] = [];
    for (const p of particlesRef.current) {
      p.vy += 0.28; // gentle gravity
      p.vx *= 0.985;
      p.vy *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vr;
      p.opacity -= p.decay;

      if (p.opacity > 0.02 && p.y < height + 40) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;
        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
        alive.push(p);
      }
    }

    particlesRef.current = alive;
    if (alive.length > 0) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, width, height);
      stopLoop();
    }
  }, [stopLoop]);

  const fire = React.useCallback(
    (options: ConfettiFireOptions = {}) => {
      if (prefersReducedMotion || typeof window === "undefined") return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const count = options.particleCount ?? 55;
      const spreadDeg = options.spread ?? 65;
      const baseAngleDeg = options.angle ?? 90;
      const startVelocity = options.startVelocity ?? 13;
      const originX = (options.origin?.x ?? 0.5) * width;
      const originY = (options.origin?.y ?? 0.6) * height;
      const colors = options.colors ?? DEFAULT_COLORS;

      for (let i = 0; i < count; i++) {
        const angleRad =
          ((baseAngleDeg + (Math.random() - 0.5) * spreadDeg) * Math.PI) / 180;
        const speed = startVelocity * (0.55 + Math.random() * 0.65);
        particlesRef.current.push({
          x: originX,
          y: originY,
          vx: Math.cos(angleRad) * speed,
          vy: -Math.sin(angleRad) * speed,
          w: 7 + Math.random() * 5,
          h: 4 + Math.random() * 4,
          color: colors[Math.floor(Math.random() * colors.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.24,
          opacity: 1,
          decay: 0.008 + Math.random() * 0.007,
          shape: Math.random() > 0.35 ? "rect" : "circle",
        });
      }

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(tick);
      }
    },
    [prefersReducedMotion, tick]
  );

  React.useImperativeHandle(ref, () => ({ fire }), [fire]);

  React.useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 z-[120] h-full w-full",
        className
      )}
      {...props}
    />
  );
});
