/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { HomepageOverlay } from './components/HomepageOverlay';
import { ResultsOverlay } from './components/ResultsOverlay';
import { GameEngine } from './game/gameEngine';
import {
  GAME_DURATION_SECONDS,
  type DifficultyLevel,
  type HudSnapshot,
  type MinimapSnapshot,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  difficultyLevel: 1,
  difficultyName: 'Silent Night',
  policeCount: 1,
  timeRemaining: GAME_DURATION_SECONDS,
  presentsDelivered: 0,
  neighbourhoodsVisited: 0,
  neighbourhoodDelivered: 0,
  neighbourhoodTotal: 0,
  neighbourhoodName: '',
  distanceToTarget: 0,
  targetLabel: '',
  promptText: null,
  promptSubtext: null,
  feedbackFlash: 'none',
  feedbackMessage: null,
  speedKmh: 0,
  altitudeM: 56,
  isCrouching: false,
  isSprinting: false,
  isJumping: false,
  stamina: 100,
  policeChasing: false,
  caughtByPolice: false,
  pointerLocked: false,
  muted: false,
  timesSpotted: 0,
  collisions: 0,
  bestScore: 0,
  webglError: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const minimapRef = useRef<MinimapSnapshot | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(
      mountRef.current,
      (snap) => setHud(snap),
      (mapSnap) => {
        minimapRef.current = mapSnap;
      },
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = (level?: DifficultyLevel) => {
    engineRef.current?.startGame(level);
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const isPlaying =
    hud.phase === 'flying' ||
    hud.phase === 'landing' ||
    hud.phase === 'walking' ||
    hud.phase === 'takeoff';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#060b19]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {hud.phase === 'menu' && (
        <HomepageOverlay onStart={handleStart} webglError={hud.webglError} />
      )}

      {isPlaying && (
        <GameHud
          hud={hud}
          minimapRef={minimapRef}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.phase === 'results' && (
        <ResultsOverlay hud={hud} onPlayAgain={() => handleStart(hud.difficultyLevel)} />
      )}
    </div>
  );
}
