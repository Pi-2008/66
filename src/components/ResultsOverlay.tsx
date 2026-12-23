import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/types';

interface ResultsOverlayProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
}

function getPerformanceRating(delivered: number): { title: string; line: string } {
  if (delivered >= 16) {
    return {
      title: 'Legend of Christmas Eve',
      line: 'Every chimney echoed with cheers across the midnight sky.',
    };
  }
  if (delivered >= 11) {
    return {
      title: 'North Pole Ace',
      line: 'An extraordinary run through thunderclouds and rooftops.',
    };
  }
  if (delivered >= 6) {
    return {
      title: 'Midnight Courier',
      line: 'Dozens of homes woke up to warm gifts beneath the tree.',
    };
  }
  return {
    title: 'Apprentice Sleigh Driver',
    line: 'The magic has started — ready for a faster midnight flight?',
  };
}

export function ResultsOverlay({ hud, onPlayAgain }: ResultsOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rating = getPerformanceRating(hud.presentsDelivered);

  // Festive gold/red/snow confetti celebration canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#fbbf24', '#ef4444', '#34d399', '#f8fafc', '#93c5fd'];
    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height * 0.5,
      vx: (Math.random() - 0.5) * 32,
      vy: 42 + Math.random() * 68,
      size: 3 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > canvas.height + 12) {
          p.y = -12;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#050a18]/78 px-4">
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 h-full w-full" />

      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-amber-200/30 bg-[#081228]/92 p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <div
          className={`text-xs font-medium tracking-widest ${
            hud.caughtByPolice ? 'text-red-400' : 'text-amber-300/90'
          }`}
        >
          {hud.caughtByPolice ? 'Busted in the Red Zone' : 'Sunrise Arrived'}
        </div>
        <h2
          className="mt-2 text-3xl font-semibold text-amber-50 sm:text-4xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {hud.caughtByPolice ? 'Caught by Police!' : rating.title}
        </h2>
        <p className="mt-2 text-sm text-sky-100/85">
          {hud.caughtByPolice
            ? 'The precinct caught you in the red zone before you reached the sleigh.'
            : rating.line}
        </p>

        {/* Key Results Strip */}
        <div className="mt-7 grid grid-cols-3 gap-3 border-y border-white/10 py-5">
          <div>
            <div className="text-[11px] text-sky-200/75">Presents</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-300">
              {hud.presentsDelivered}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-sky-200/75">Villages</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-50">
              {hud.neighbourhoodsVisited}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-sky-200/75">Final Score</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-300">
              {hud.presentsDelivered}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-sky-200/75">
          <span className="tabular-nums">
            Level {hud.difficultyLevel} ({hud.difficultyName})
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Best: {hud.bestScore}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Spotted: {hud.timesSpotted}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Collisions: {hud.collisions}</span>
        </div>

        <button
          type="button"
          onClick={onPlayAgain}
          className="mt-7 cursor-pointer whitespace-nowrap rounded-lg bg-[#b91c28] px-8 py-3.5 text-sm font-semibold tracking-wider text-amber-50 shadow-[0_12px_28px_rgba(185,28,40,0.42)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#cf2230] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 active:translate-y-0"
        >
          PLAY AGAIN
        </button>
      </div>
    </div>
  );
}
