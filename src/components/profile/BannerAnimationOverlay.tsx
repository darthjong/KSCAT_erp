interface BannerAnimationOverlayProps {
  effect: string;
}

const RAIN_DROPS = [8, 18, 29, 39, 51, 63, 74, 86, 94];
const SNOW_FLAKES = [
  { left: '10%', delay: '0s', size: 5 },
  { left: '24%', delay: '1.2s', size: 4 },
  { left: '38%', delay: '2.4s', size: 6 },
  { left: '52%', delay: '0.6s', size: 4 },
  { left: '66%', delay: '3.1s', size: 5 },
  { left: '80%', delay: '1.8s', size: 6 },
  { left: '91%', delay: '2.8s', size: 4 },
];
const CONFETTI_BITS = [
  { left: '12%', color: '#fbbf24', delay: '0s' },
  { left: '26%', color: '#38bdf8', delay: '0.7s' },
  { left: '41%', color: '#fb7185', delay: '1.4s' },
  { left: '57%', color: '#4ade80', delay: '0.3s' },
  { left: '72%', color: '#c084fc', delay: '1.9s' },
  { left: '88%', color: '#f97316', delay: '1.1s' },
];

export function BannerAnimationOverlay({ effect }: BannerAnimationOverlayProps) {
  if (!effect || effect === 'none' || effect === 'cinematic_pan') {
    return null;
  }

  if (effect === 'aurora_ribbon') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="kscat-anim-aurora absolute -left-1/4 top-2 h-14 w-[150%] rounded-full blur-md"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,182,212,0) 0%, rgba(45,212,191,0.55) 28%, rgba(56,189,248,0.6) 52%, rgba(168,85,247,0.45) 75%, rgba(6,182,212,0) 100%)',
          }}
        />
        <div
          className="kscat-anim-aurora absolute -left-1/4 top-12 h-12 w-[145%] rounded-full blur-lg"
          style={{
            animationDelay: '-4.2s',
            background:
              'linear-gradient(90deg, rgba(59,130,246,0) 0%, rgba(59,130,246,0.5) 35%, rgba(139,92,246,0.55) 65%, rgba(59,130,246,0) 100%)',
          }}
        />
      </div>
    );
  }

  if (effect === 'silk_wave') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="kscat-anim-silk absolute -inset-y-6 -left-1/2 w-[90%]"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 45%, rgba(255,255,255,0.08) 65%, transparent 100%)',
          }}
        />
      </div>
    );
  }

  if (effect === 'slice_cascade') {
    return (
      <div className="pointer-events-none absolute inset-0 grid grid-cols-6 overflow-hidden" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="kscat-anim-slice bg-white/40 border-r border-white/10"
            style={{ animationDelay: `${i * 0.35}s` }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'curtain_split') {
    return (
      <div className="pointer-events-none absolute inset-0 flex overflow-hidden" aria-hidden="true">
        <div
          className="kscat-anim-smoke flex-1"
          style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.25) 0%, transparent 100%)' }}
        />
        <div
          className="kscat-anim-smoke flex-1"
          style={{
            animationDelay: '-5.5s',
            background: 'linear-gradient(270deg, rgba(255,255,255,0.25) 0%, transparent 100%)',
          }}
        />
      </div>
    );
  }

  if (effect === 'parallax_glow') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="kscat-anim-glow absolute -top-12 left-1/4 w-48 h-48 rounded-full blur-2xl"
          style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.5) 0%, transparent 70%)' }}
        />
      </div>
    );
  }

  if (effect === 'rainfall_mist') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-slate-900/15" aria-hidden="true">
        {RAIN_DROPS.map((left, idx) => (
          <div
            key={left}
            className="kscat-anim-rain absolute top-0 w-[1.5px] h-10 bg-white/55 rounded-full"
            style={{ left: `${left}%`, animationDelay: `${(idx * 0.21) % 1.4}s` }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'gentle_snowfall') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {SNOW_FLAKES.map((flake, idx) => (
          <div
            key={idx}
            className="kscat-anim-snow absolute top-0 rounded-full bg-white/85"
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              animationDelay: flake.delay,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'atmospheric_smoke') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="kscat-anim-smoke absolute -left-16 bottom-0 w-72 h-28 rounded-full blur-2xl"
          style={{ background: 'rgba(255,255,255,0.34)' }}
        />
        <div
          className="kscat-anim-smoke absolute -right-12 top-2 w-64 h-24 rounded-full blur-2xl"
          style={{ animationDelay: '-5s', background: 'rgba(255,255,255,0.24)' }}
        />
      </div>
    );
  }

  if (effect === 'fireworks_burst') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {[
          { left: '22%', top: '26%', color: 'rgba(253,224,71,0.85)', delay: '0s' },
          { left: '72%', top: '22%', color: 'rgba(56,189,248,0.85)', delay: '1.1s' },
          { left: '48%', top: '34%', color: 'rgba(251,113,133,0.85)', delay: '1.9s' },
        ].map((burst, idx) => (
          <div
            key={idx}
            className="kscat-anim-firework absolute w-14 h-14 rounded-full"
            style={{
              left: burst.left,
              top: burst.top,
              border: `2px dashed ${burst.color}`,
              boxShadow: `0 0 18px ${burst.color}`,
              animationDelay: burst.delay,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'confetti_shower') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {CONFETTI_BITS.map((bit, idx) => (
          <div
            key={idx}
            className="kscat-anim-confetti absolute top-0 w-2 h-3 rounded-[2px]"
            style={{
              left: bit.left,
              backgroundColor: bit.color,
              animationDelay: bit.delay,
            }}
          />
        ))}
      </div>
    );
  }

  return null;
}
