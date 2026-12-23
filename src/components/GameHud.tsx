import { useEffect, useRef } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { drawMinimap } from '../game/minimap';
import type { HudSnapshot, MinimapSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  minimapRef: React.MutableRefObject<MinimapSnapshot | null>;
  onToggleMute: () => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function phaseLabel(phase: HudSnapshot['phase']): string {
  switch (phase) {
    case 'flying':
      return 'Sleigh Flight';
    case 'landing':
      return 'Landing in Village';
    case 'walking':
      return 'Village Delivery';
    case 'takeoff':
      return 'Ascending';
    default:
      return '';
  }
}

export function GameHud({ hud, minimapRef, onToggleMute }: GameHudProps) {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Redraw minimap at ~24fps synced to latest ref without competing with the 3D render loop
  useEffect(() => {
    let raf = 0;
    let lastDraw = 0;
    const renderMap = (now: number) => {
      if (now - lastDraw > 42 && mapCanvasRef.current && minimapRef.current) {
        lastDraw = now;
        drawMinimap(mapCanvasRef.current, minimapRef.current);
      }
      raf = requestAnimationFrame(renderMap);
    };
    raf = requestAnimationFrame(renderMap);
    return () => cancelAnimationFrame(raf);
  }, [minimapRef]);

  const urgentTime = hud.timeRemaining <= 20;
  const warningTime = hud.timeRemaining <= 60 && !urgentTime;

  const vignetteClass =
    hud.policeChasing || hud.feedbackFlash === 'police'
      ? 'vignette-police opacity-100'
      : hud.feedbackFlash === 'hit'
        ? 'vignette-hit opacity-100'
        : hud.feedbackFlash === 'spotted'
          ? 'vignette-spotted opacity-100'
          : hud.feedbackFlash === 'delivery'
            ? 'vignette-delivery opacity-100'
            : hud.feedbackFlash === 'cloud'
              ? 'vignette-lightning opacity-100'
              : 'opacity-0';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Subtle dark framing vignette when Santa is crouching for obvious visual feedback */}
      <div
        className={`vignette-crouch fixed inset-0 transition-opacity duration-200 ${
          hud.isCrouching ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Screen-edge feedback vignette (compositor-only opacity) */}
      <div className={`fixed inset-0 transition-opacity duration-200 ${vignetteClass}`} />

      {/* Top HUD Bar */}
      <div className="flex items-start justify-between px-4 pt-4 md:px-6 md:pt-5">
        {/* Top-Left: Timer & Gameplay Phase */}
        <div className="min-w-[156px] rounded-xl border border-amber-200/20 bg-[#070f23]/84 px-4 py-2.5 shadow-lg">
          <div className="text-[11px] font-medium tracking-wide text-sky-200/80">
            {phaseLabel(hud.phase)} · Lv {hud.difficultyLevel}
          </div>
          <div
            className={`mt-0.5 font-mono text-2xl font-semibold leading-none tabular-nums ${
              urgentTime
                ? 'text-red-400'
                : warningTime
                  ? 'text-amber-300'
                  : 'text-amber-50'
            }`}
          >
            {formatTime(hud.timeRemaining)}
          </div>
          {hud.phase === 'flying' && (
            <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px] tabular-nums text-sky-200/75">
              <span>{hud.speedKmh} km/h</span>
              <span aria-hidden="true">·</span>
              <span>{hud.altitudeM} m</span>
            </div>
          )}
          {hud.phase === 'walking' && (
            <div className="mt-1.5 space-y-1 text-[11px] tabular-nums">
              <div className="text-emerald-300/90">
                {hud.neighbourhoodDelivered}/{hud.neighbourhoodTotal} houses here
              </div>
              <div
                className={
                  hud.isSprinting
                    ? 'font-semibold text-sky-300'
                    : hud.isCrouching
                      ? 'font-semibold text-amber-300'
                      : hud.isJumping
                        ? 'font-semibold text-emerald-300'
                        : 'text-sky-200/65'
                }
              >
                {hud.isJumping
                  ? 'Jumping'
                  : hud.isSprinting
                    ? 'Sprinting'
                    : hud.isCrouching
                      ? 'Crouching (Stealth)'
                      : 'Standing'}
              </div>
              {/* Compact sprint stamina bar */}
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-75 ${
                    hud.stamina < 25 ? 'bg-red-400' : 'bg-sky-300'
                  }`}
                  style={{ width: `${hud.stamina}%` }}
                />
              </div>
              <div className={hud.policeChasing ? 'font-semibold text-red-400' : 'text-red-300/75'}>
                {hud.policeChasing
                  ? `${hud.policeCount} police chasing!`
                  : `${hud.policeCount} police · Avoid red zone`}
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: Persistent Navigation Map (ONLY source of navigation markers) */}
        <div className="flex flex-col items-center">
          <div className="rounded-full bg-[#060c1d]/85 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
            <canvas
              ref={mapCanvasRef}
              width={148}
              height={148}
              className="block h-[112px] w-[112px] md:h-[132px] md:w-[132px]"
              aria-label="Navigation map"
            />
          </div>
          <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-amber-200/18 bg-[#070f23]/84 px-3 py-1 text-xs text-amber-50">
            <span className="max-w-[140px] truncate font-medium">{hud.targetLabel}</span>
            <span aria-hidden="true" className="text-amber-300/60">·</span>
            <span className="font-mono tabular-nums text-amber-300">
              {hud.distanceToTarget} m
            </span>
          </div>
        </div>

        {/* Top-Right: Presents Delivered + Audio Toggle */}
        <div className="flex items-start gap-2">
          <div className="rounded-xl border border-amber-200/20 bg-[#070f23]/84 px-4 py-2.5 text-right shadow-lg">
            <div className="text-[11px] font-medium tracking-wide text-sky-200/80">
              Presents Delivered
            </div>
            <div className="mt-0.5 font-mono text-2xl font-semibold leading-none tabular-nums text-amber-300">
              {hud.presentsDelivered}
            </div>
            <div className="mt-1.5 text-[11px] tabular-nums text-sky-200/75">
              {hud.neighbourhoodsVisited} {hud.neighbourhoodsVisited === 1 ? 'village' : 'villages'}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="pointer-events-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-amber-200/20 bg-[#070f23]/84 text-amber-100 shadow-lg transition-colors hover:bg-[#101e40] focus-visible:outline-2 focus-visible:outline-amber-300"
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            title={hud.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Transient Event Toast or Persistent Police Chase Banner below minimap */}
      {(hud.feedbackMessage || hud.policeChasing) && (
        <div className="mt-3 flex justify-center">
          <div
            className={`rounded-lg border px-4 py-1.5 text-xs font-medium shadow-lg ${
              hud.policeChasing || hud.feedbackFlash === 'police'
                ? 'border-red-400/70 bg-[#2b0f18]/92 text-red-100'
                : hud.feedbackFlash === 'hit' || hud.feedbackFlash === 'spotted'
                  ? 'border-amber-400/50 bg-[#2b1414]/90 text-amber-100'
                  : hud.feedbackFlash === 'delivery'
                    ? 'border-emerald-400/45 bg-[#0a231c]/90 text-emerald-100'
                    : 'border-sky-300/30 bg-[#091633]/88 text-sky-100'
            }`}
          >
            {hud.policeChasing
              ? hud.policeCount > 1
                ? `${hud.policeCount} police chasing — sprint to your sleigh!`
                : 'Police chasing — escape to your sleigh!'
              : hud.feedbackMessage}
          </div>
        </div>
      )}

      {/* Subtle center crosshair dot during walking mode */}
      {hud.phase === 'walking' && (
        <div
          className={`fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 ${
            hud.isCrouching
              ? 'h-2 w-2 bg-amber-300/85'
              : 'h-1.5 w-1.5 bg-white/60'
          }`}
        />
      )}

      {/* Bottom Context Action Prompt + Minimal Controls Legend */}
      <div className="fixed bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        {hud.promptText && (
          <div className="rounded-xl border border-amber-300/50 bg-[#0a132b]/90 px-5 py-2.5 text-center shadow-2xl">
            <div className="text-sm font-semibold text-amber-200">{hud.promptText}</div>
            {hud.promptSubtext && (
              <div className="mt-0.5 text-xs text-sky-100/80">{hud.promptSubtext}</div>
            )}
          </div>
        )}

        <div className="whitespace-nowrap rounded-lg border border-white/10 bg-[#060d1f]/78 px-3.5 py-1.5 text-[11px] text-sky-100/80">
          {hud.phase === 'walking' ? (
            <span>WASD walk · Shift sprint · Space jump · C/Ctrl crouch · E deliver/bell</span>
          ) : (
            <span>WASD / Arrows fly · Hold click & point up to climb · Space / Ctrl altitude</span>
          )}
        </div>
      </div>
    </div>
  );
}
