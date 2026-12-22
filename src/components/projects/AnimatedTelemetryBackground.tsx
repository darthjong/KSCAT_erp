import { useEffect, useRef } from 'react';

interface AnimatedTelemetryBackgroundProps {
  accentColor?: string;
  secondaryColor?: string;
  celebrate?: boolean;
}

interface NodeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hueType: 'primary' | 'secondary' | 'neutral';
  pulseOffset: number;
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

function parseHexToRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Interactive 60fps HTML5 Canvas background rendering a drifting telemetry node
 * constellation with ambient gradient waves, pointer attraction lines, and an
 * optional celebration confetti burst.
 */
export function AnimatedTelemetryBackground({
  accentColor = '#f59e0b',
  secondaryColor = '#38bdf8',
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

    const primaryRgb = parseHexToRgb(accentColor, [245, 158, 11]);
    const secondaryRgb = parseHexToRgb(secondaryColor, [56, 189, 248]);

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

    const nodeCount = Math.min(82, Math.max(36, Math.round((width * height) / 21000)));
    const nodes: NodeParticle[] = Array.from({ length: nodeCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: Math.random() * 2.1 + 1.1,
      hueType: idx % 5 === 0 ? 'primary' : idx % 3 === 0 ? 'secondary' : 'neutral',
      pulseOffset: Math.random() * Math.PI * 2,
    }));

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
      const cy = height * 0.38;
      const burst: ConfettiPiece[] = Array.from({ length: 76 }, () => {
        const angle = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        const speed = 3.5 + Math.random() * 7.5;
        return {
          x: cx + (Math.random() - 0.5) * 140,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.2,
          size: 4 + Math.random() * 6,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.24,
          color: palette[Math.floor(Math.random() * palette.length)],
          life: 0,
          maxLife: 110 + Math.random() * 75,
        };
      });
      confetti = confetti.concat(burst);
    };

    const pointer = { x: -9999, y: -9999, active: false };

    const handlePointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const handlePointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    let rafId = 0;
    let t = 0;

    const drawFrame = (advance: boolean) => {
      if (advance) t += 0.008;

      // Deep midnight industrial backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#06101e');
      bgGrad.addColorStop(0.5, '#0b1c33');
      bgGrad.addColorStop(1, '#081526');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Slow drifting ambient radial light orbs
      const orb1X = width * (0.22 + Math.sin(t * 0.8) * 0.08);
      const orb1Y = height * (0.24 + Math.cos(t * 0.6) * 0.07);
      const g1 = ctx.createRadialGradient(orb1X, orb1Y, 0, orb1X, orb1Y, Math.max(width, height) * 0.42);
      g1.addColorStop(0, `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, 0.19)`);
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const orb2X = width * (0.8 + Math.cos(t * 0.7) * 0.07);
      const orb2Y = height * (0.76 + Math.sin(t * 0.5) * 0.08);
      const g2 = ctx.createRadialGradient(orb2X, orb2Y, 0, orb2X, orb2Y, Math.max(width, height) * 0.38);
      g2.addColorStop(0, `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, 0.16)`);
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Subtle perspective horizon grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
      ctx.lineWidth = 1;
      const gridStep = 64;
      const driftX = (t * 24) % gridStep;
      const driftY = (t * 16) % gridStep;
      ctx.beginPath();
      for (let x = -gridStep + driftX; x < width + gridStep; x += gridStep) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = -gridStep + driftY; y < height + gridStep; y += gridStep) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Move nodes
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        if (advance) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -20) n.x = width + 20;
          if (n.x > width + 20) n.x = -20;
          if (n.y < -20) n.y = height + 20;
          if (n.y > height + 20) n.y = -20;

          if (pointer.active) {
            const dx = pointer.x - n.x;
            const dy = pointer.y - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 190) {
              const force = (1 - dist / 190) * 0.025;
              n.x += dx * force * 0.28;
              n.y += dy * force * 0.28;
            }
          }
        }
      }

      // Draw constellation connections
      const linkDist = 148;
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < linkDist) {
            const alpha = (1 - dist / linkDist) * 0.22;
            const isPrimary = a.hueType === 'primary' || b.hueType === 'primary';
            ctx.strokeStyle = isPrimary
              ? `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, ${alpha})`
              : `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, ${alpha})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        if (pointer.active) {
          const pDist = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (pDist < 175) {
            const pAlpha = (1 - pDist / 175) * 0.35;
            ctx.strokeStyle = `rgba(226, 232, 240, ${pAlpha})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Draw pulsing nodes
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        const pulse = 0.72 + Math.sin(t * 2.4 + n.pulseOffset) * 0.28;
        const color =
          n.hueType === 'primary'
            ? `rgba(${primaryRgb[0]}, ${primaryRgb[1]}, ${primaryRgb[2]}, ${0.8 * pulse})`
            : n.hueType === 'secondary'
              ? `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, ${0.78 * pulse})`
              : `rgba(226, 232, 240, ${0.42 * pulse})`;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * (0.9 + pulse * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }

      // Optional celebration confetti burst
      if (confetti.length > 0) {
        const next: ConfettiPiece[] = [];
        for (let i = 0; i < confetti.length; i += 1) {
          const c = confetti[i];
          c.life += 1;
          c.x += c.vx;
          c.y += c.vy;
          c.vy += 0.16;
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
            next.push(c);
          }
        }
        confetti = next;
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
  }, [accentColor, secondaryColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
