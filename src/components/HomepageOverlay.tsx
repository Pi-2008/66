import { useState } from 'react';
import { DIFFICULTY_LEVELS, type DifficultyLevel } from '../game/types';

interface HomepageOverlayProps {
  onStart: (level: DifficultyLevel) => void;
  webglError: string | null;
}

const INSTRUCTIONS = [
  'You have four minutes to deliver as many presents as possible.',
  'Fly Santa’s sleigh through the storm.',
  'Avoid storm clouds and high-rise buildings.',
  'Follow the navigation map to reach delivery locations.',
  'Land in residential neighbourhoods.',
  'Walk, sprint, or jump to houses and deliver presents.',
  'Avoid the shifting red zone or outrun the police to your sleigh.',
];

const LEVEL_LIST: DifficultyLevel[] = [1, 2, 3, 4, 5];

export function HomepageOverlay({ onStart, webglError }: HomepageOverlayProps) {
  const [showLevels, setShowLevels] = useState(false);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#050a18]/88 via-[#050a18]/32 to-[#050a18]/55 px-6 py-8 md:px-12 md:py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-start justify-center lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        {/* Hero Title & Primary Action / 5-Level Difficulty Selector */}
        <div className="pointer-events-auto max-w-xl">
          <h1
            className="text-balance text-4xl font-semibold leading-[1.06] tracking-tight text-amber-50 sm:text-5xl lg:text-6xl"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Santa&rsquo;s Midnight Delivery
          </h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-sky-100/90">
            Deliver Christmas magic before sunrise.
          </p>

          {webglError ? (
            <div className="mt-7 rounded-xl border border-red-400/35 bg-[#1b0e14]/90 px-5 py-4 text-sm text-red-100">
              {webglError}
            </div>
          ) : !showLevels ? (
            <div className="mt-8">
              <button
                type="button"
                onClick={() => setShowLevels(true)}
                className="cursor-pointer whitespace-nowrap rounded-lg bg-[#b91c28] px-8 py-3.5 text-sm font-semibold tracking-wider text-amber-50 shadow-[0_12px_32px_rgba(185,28,40,0.42)] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#cf2230] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 active:translate-y-0"
              >
                START DELIVERY
              </button>
            </div>
          ) : (
            <div className="mt-7 rounded-xl border border-amber-200/25 bg-[#071024]/92 p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2
                  className="text-lg font-semibold text-amber-200"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Choose Difficulty
                </h2>
                <button
                  type="button"
                  onClick={() => setShowLevels(false)}
                  className="cursor-pointer text-xs text-sky-200/75 hover:text-amber-200"
                >
                  Back
                </button>
              </div>
              <div className="mt-3.5 space-y-2">
                {LEVEL_LIST.map((lvl) => {
                  const cfg = DIFFICULTY_LEVELS[lvl];
                  const isMax = lvl === 5;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onStart(lvl)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 ${
                        isMax
                          ? 'border-red-400/55 bg-[#2a1019]/92 text-red-50 hover:bg-[#3d1522]'
                          : 'border-amber-200/18 bg-[#0c1a38]/90 text-slate-100 hover:border-amber-300/45 hover:bg-[#142952]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold">
                          Level {lvl} — {cfg.name}
                        </div>
                        <div className="text-xs text-sky-200/75">{cfg.description}</div>
                      </div>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          isMax ? 'text-red-300' : 'text-amber-300'
                        }`}
                      >
                        {cfg.policeCount} {cfg.policeCount === 1 ? 'Police' : 'Police'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Crisp Gameplay Instructions */}
        <div className="pointer-events-auto mt-8 w-full max-w-md rounded-xl border border-amber-200/20 bg-[#071024]/82 p-6 shadow-2xl lg:mt-0">
          <h2
            className="text-lg font-semibold text-amber-200"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            How to play
          </h2>
          <ol className="mt-4 space-y-2.5 text-sm leading-snug text-slate-200">
            {INSTRUCTIONS.map((line, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-amber-300/90">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
          <div className="mt-5 border-t border-white/10 pt-3.5 text-xs text-sky-200/75">
            WASD move · Shift sprint · Space jump/climb · C/Ctrl crouch · E deliver/bell
          </div>
        </div>
      </div>
    </div>
  );
}
