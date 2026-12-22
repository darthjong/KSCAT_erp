import { useEffect, useRef } from 'react';

interface AnimatedTelemetryBackgroundProps {
  accentColor?: string;
  secondaryColor?: string;
  variant?: 'dark' | 'light';
  celebrate?: boolean;
}

interface DriftParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  tone: 'accent' | 'secondary' | 'neutral';
  orbitRadius: number;
}

interface PulseRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
}

function parseHexToRgb(
  hex: string | undefined,
  fallback: [number, number, number]
): [number, number, number] {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Generative HTML5 Canvas background inspired by Toshiya Marukubo's harmonic
 * flow-field art: layered translucent sine ribbons, luminous drifting motes,
 * pointer-reactive concentric ripples, and an optional celebration confetti burst.
 * Supports both `dark` (midnight luminous) and `light` (soft misty editorial) modes.
 */
export function AnimatedTelemetryBackground({
  accentColor = '#f59e0b',
  secondaryColor = '#38bdf8',
  variant = 'dark',
  celebrate = false,
}: AnimatedTelemetryBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const celebrateRef = useRef(false);
  const spawnConfettiRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (celebrate && !celebrateRef.current) {
      spawnConfettiRef.current?.();
    }
    celebrateRef.current = celebrate;
  }, [celebrate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isDark = variant === 'dark';
    const primaryRgb = parseHexToRgb(accentColor, isDark ? [245, 158, 11] : [234, 88, 12]);
    const secondaryRgb = parseHexToRgb(secondaryColor, isDark ? [56, 189, 248] : [37, 99, 235]);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    // Flowing harmonic particle motes
    const particleCount = Math.min(96, Math.max(44, Math.round((width * height) / 18000)));
    const particles: DriftParticle[] = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.1 + 0.9,
      vx: Math.random() * 0.45 + 0.14,
      vy: (Math.random() - 0.5) * 0.28,
      phase: Math.random() * Math.PI * 2,
      tone: i % 5 === 0 ? 'accent' : i % 2 === 0 ? 'secondary' : 'neutral',
      orbitRadius: 8 + Math.random() * 20,
    }));

    let rings: PulseRing[] = [];
    let confetti: ConfettiPiece[] = [];
    spawnConfettiRef.current = () => {
      const palette = [
        `rgb(${primaryRgb.join(',')})`,
        `rgb(${secondaryRgb.join(',')})`,
        '#10b981',
        '#ffffff',
        '#f97316',
      ];
      const cx = width * 0.5;
      const cy = height * 0.36;
      const burst: ConfettiPiece[] = Array.from({ length: 84 }, () => {
        const angle = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
        const speed = 3.6 + Math.random() * 7.8;
        return {
          x: cx + (Math.random() - 0.5) * 140,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.4,
          size: 4 + Math.random() * 6,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          color: palette[Math.floor(Math.random() * palette.length)],
          life: 0,
          maxLife: 115 + Math.random() * 75,
        };
      });
      confetti = confetti.concat(burst);
    };

    const pointer = { x: width * 0.5, y: height * 0.5, targetX: width * 0.5, targetY: height * 0.5, active: false };
    let lastRingAt = 0;

    const handlePointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;
      const now = performance.now();
      if (now - lastRingAt > 260 && rings.length < 8) {
        rings.push({
          x: e.clientX,
          y: e.clientY,
          radius: 8,
          maxRadius: 96 + Math.random() * 64,
          alpha: isDark ? 0.28 : 0.16,
        });
        lastRingAt = now;
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    const ribbonCount = 16;
    const stepX = 18;
    let rafId = 0;
    let t = 0;

    const drawRibbonWaves = () => {
      const pointerInfluenceX = (pointer.x / Math.max(1, width) - 0.5) * 2;
      const pointerInfluenceY = (pointer.y / Math.max(1, height) - 0.5) * 2;

      ctx.save();
      if (isDark) {
        ctx.globalCompositeOperation = 'screen';
      }

      for (let i = 0; i < ribbonCount; i += 1) {
        const progress = i / (ribbonCount - 1);
        const baseY = height * (0.2 + progress * 0.62);
        const amp1 = (26 + Math.sin(t * 0.4 + i * 0.45) * 18) * (0.65 + progress * 0.5);
        const amp2 = 16 + Math.cos(t * 0.35 + i * 0.32) * 10;
        const freq1 = 0.0028 + progress * 0.0014;
        const freq2 = 0.0052 + (1 - progress) * 0.0018;
        const phase = t * (0.7 + progress * 0.45) + i * 0.42;

        ctx.beginPath();
        for (let x = -stepX; x <= width + stepX; x += stepX) {
          const nx = x / Math.max(1, width);
          const envelope = Math.sin(nx * Math.PI);
          const wave1 = Math.sin(x * freq1 + phase + pointerInfluenceX * 0.7) * amp1;
          const wave2 = Math.cos(x * freq2 - phase * 0.65) * amp2;
          const pull = pointerInfluenceY * 32 * envelope * (0.4 + progress * 0.6);
          const y = baseY + (wave1 + wave2) * (0.55 + envelope * 0.75) + pull;
          if (x === -stepX) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        const r = Math.round(secondaryRgb[0] + (primaryRgb[0] - secondaryRgb[0]) * progress);
        const g = Math.round(secondaryRgb[1] + (primaryRgb[1] - secondaryRgb[1]) * progress);
        const b = Math.round(secondaryRgb[2] + (primaryRgb[2] - secondaryRgb[2]) * progress);
        const alpha = isDark
          ? 0.09 + Math.sin(progress * Math.PI) * 0.16
          : 0.06 + Math.sin(progress * Math.PI) * 0.085;

        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = isDark ? 1.15 + Math.sin(progress * Math.PI) * 1.1 : 1.05 + Math.sin(progress * Math.PI) * 0.7;
        ctx.stroke();

        // Delicate soft filled wave band on every 4th ribbon
        if (i % 4 === 0) {
          ctx.lineTo(width + stepX, height);
          ctx.lineTo(-stepX, height);
          ctx.closePath();
          const fillAlpha = isDark ? 0.025 : 0.018;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${fillAlpha})`;
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const drawFrame = (advance: boolean) => {
      if (advance) {
        t += 0.012;
        pointer.x += (pointer.targetX - pointer.x) * 0.06;
        pointer.y += (pointer.targetY - pointer.y) * 0.06;
      }

      // Base Canvas Gradient
      const bg = ctx.createLinearGradient(0, 0, width, height);
      if (isDark) {
        bg.addColorStop(0, '#050b16');
        bg.addColorStop(0.5, '#091529');
        bg.addColorStop(1, '#061120');
      } else {
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(0.5, '#f1f5f9');
        bg.addColorStop(1, '#eef2f7');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient light blooms
      const glow1X = width * (0.24 + Math.sin(t * 0.35) * 0.09);
      const glow1Y = height * (0.3 + Math.cos(t * 0.28) * 0.08);
      const g1 = ctx.createRadialGradient(glow1X, glow1Y, 0, glow1X, glow1Y, Math.max(width, height) * 0.48);
      g1.addColorStop(
        0,
        `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, ${isDark ? 0.16 : 0.075})`
      );
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const glow2X = width * (0.78 + Math.cos(t * 0.3) * 0.08);
      const glow2Y = height * (0.72 + Math.sin(t * 0.26) * 0.09);
      const g2 = ctx.createRadialGradient(glow2X, glow2Y, 0, glow2X, glow2Y, Math.max(width, height) * 0.44);
      g2.addColorStop(
        0,
        `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, ${isDark ? 0.13 : 0.06})`
      );
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Signature Toshiya Marukubo-style harmonic flowing ribbons
      drawRibbonWaves();

      // Delicate harmonic particles with orbital shimmer and subtle wave trails
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (advance) {
          p.x += p.vx;
          p.y += p.vy + Math.sin(t * 1.1 + p.phase) * 0.22;
          if (p.x > width + 24) p.x = -24;
          if (p.y < -24) p.y = height + 24;
          if (p.y > height + 24) p.y = -24;
        }

        const px = p.x + Math.cos(t * 0.9 + p.phase) * p.orbitRadius * 0.25;
        const py = p.y + Math.sin(t * 1.2 + p.phase) * p.orbitRadius * 0.2;
        const shimmer = 0.55 + Math.sin(t * 2.2 + p.phase) * 0.45;

        const baseColor =
          p.tone === 'accent'
            ? primaryRgb
            : p.tone === 'secondary'
              ? secondaryRgb
              : isDark
                ? [226, 232, 240]
                : [100, 116, 139];

        const alpha = isDark ? 0.24 + shimmer * 0.48 : 0.16 + shimmer * 0.26;
        ctx.fillStyle = `rgba(${baseColor[0]}, ${baseColor[1]}, ${baseColor[2]}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r * (0.75 + shimmer * 0.45), 0, Math.PI * 2);
        ctx.fill();

        // Subtle connecting shimmer lines for nearby same-current motes
        if (pointer.active) {
          const d = Math.hypot(px - pointer.x, py - pointer.y);
          if (d < 155) {
            const lineAlpha = (1 - d / 155) * (isDark ? 0.26 : 0.14);
            ctx.strokeStyle = `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, ${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Concentric pointer pulse rings
      if (rings.length > 0) {
        const nextRings: PulseRing[] = [];
        for (let i = 0; i < rings.length; i += 1) {
          const ring = rings[i];
          if (advance) {
            ring.radius += 1.6;
            ring.alpha *= 0.965;
          }
          if (ring.radius < ring.maxRadius && ring.alpha > 0.01) {
            ctx.strokeStyle = `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, ${ring.alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
            ctx.stroke();
            nextRings.push(ring);
          }
        }
        rings = nextRings;
      }

      // Optional celebration confetti burst (used on guest form submit)
      if (confetti.length > 0) {
        const nextConfetti: ConfettiPiece[] = [];
        for (let i = 0; i < confetti.length; i += 1) {
          const c = confetti[i];
          c.life += 1;
          c.x += c.vx;
          c.y += c.vy;
          c.vy += 0.15;
          c.vx *= 0.99;
          c.rotation += c.vRot;
          if (c.life < c.maxLife) {
            const fade = Math.max(0, 1 - c.life / c.maxLife);
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.rotation);
            ctx.globalAlpha = fade;
            ctx.fillStyle = c.color;
            ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.66);
            ctx.restore();
            nextConfetti.push(c);
          }
        }
        confetti = nextConfetti;
      }
    };

    const tick = () => {
      if (document.visibilityState === 'visible') {
        drawFrame(true);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    if (prefersReduced) {
      drawFrame(false);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      spawnConfettiRef.current = null;
    };
  }, [accentColor, secondaryColor, variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
