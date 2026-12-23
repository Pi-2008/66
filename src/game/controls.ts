/**
 * Unified first-person input controller supporting:
 * - WASD + Arrow keys
 * - Space (ascend) / Control, Shift, or C (descend)
 * - E (interact / deliver present / board sleigh)
 * - Pointer Lock mouse look with seamless drag-to-look fallback (works in iframes!)
 */
export class InputController {
  public keys: Record<string, boolean> = {};
  public yaw = 0;
  public pitch = 0;
  public pointerLocked = false;
  public consumeInteract = false;
  public consumeJump = false;
  public crouchToggled = false;
  public mouseDown = false;

  private canvas: HTMLCanvasElement;
  private isDragging = false;
  private lastX = 0;
  private lastY = 0;
  private active = false;
  private minPitch = -1.2;
  private maxPitch = 1.2;
  private sensitivity = 0.0024;
  private onPointerLockChange?: (locked: boolean) => void;
  private onFirstInteraction?: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    onPointerLockChange?: (locked: boolean) => void,
    onFirstInteraction?: () => void,
  ) {
    this.canvas = canvas;
    this.onPointerLockChange = onPointerLockChange;
    this.onFirstInteraction = onFirstInteraction;
    this.bind();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys = {};
      this.isDragging = false;
      this.mouseDown = false;
      this.consumeInteract = false;
      this.consumeJump = false;
      this.crouchToggled = false;
      this.exitPointerLock();
    }
  }

  public resetCrouch(): void {
    this.crouchToggled = false;
  }

  public isSprinting(): boolean {
    return Boolean(this.keys['ShiftLeft']) || Boolean(this.keys['ShiftRight']);
  }

  public isCrouching(): boolean {
    return (
      this.crouchToggled ||
      Boolean(this.keys['ControlLeft']) ||
      Boolean(this.keys['ControlRight'])
    );
  }

  public setPitchLimits(min: number, max: number): void {
    this.minPitch = min;
    this.maxPitch = max;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
  }

  public setLook(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, pitch));
  }

  public requestPointerLock(): void {
    if (!this.active) return;
    try {
      if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
        const res = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Silently fall back to drag-to-look when pointer lock is blocked
          });
        }
      }
    } catch {
      // Fall back to drag-to-look
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      if (this.active) e.preventDefault();
    }
    if (!this.active) return;
    this.keys[e.code] = true;
    if (e.code === 'KeyE' && !e.repeat) {
      this.consumeInteract = true;
    }
    if (e.code === 'Space' && !e.repeat) {
      this.consumeJump = true;
    }
    if (e.code === 'KeyC' && !e.repeat) {
      this.crouchToggled = !this.crouchToggled;
    }
    this.onFirstInteraction?.();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleBlur = (): void => {
    this.keys = {};
    this.isDragging = false;
    this.mouseDown = false;
  };

  private handlePointerLock = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    this.onPointerLockChange?.(this.pointerLocked);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.active) return;
    this.onFirstInteraction?.();
    if (e.button === 0) {
      this.isDragging = true;
      this.mouseDown = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
    }
  };

  private handleMouseUp = (): void => {
    this.isDragging = false;
    this.mouseDown = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.active) return;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * this.sensitivity;
      this.pitch -= e.movementY * this.sensitivity;
      this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw -= dx * this.sensitivity * 1.65;
      this.pitch -= dy * this.sensitivity * 1.45;
      this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (!this.active || e.touches.length === 0) return;
    this.isDragging = true;
    this.lastX = e.touches[0].clientX;
    this.lastY = e.touches[0].clientY;
    this.onFirstInteraction?.();
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (!this.active || !this.isDragging || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - this.lastX;
    const dy = e.touches[0].clientY - this.lastY;
    this.lastX = e.touches[0].clientX;
    this.lastY = e.touches[0].clientY;
    this.yaw -= dx * this.sensitivity * 1.9;
    this.pitch -= dy * this.sensitivity * 1.6;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
  };

  private handleTouchEnd = (): void => {
    this.isDragging = false;
  };

  public getForwardInput(): number {
    const f = this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0;
    const b = this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0;
    return f - b;
  }

  public getStrafeInput(): number {
    const r = this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0;
    const l = this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0;
    return r - l;
  }

  public getVerticalInput(): number {
    const up = this.keys['Space'] ? 1 : 0;
    const down =
      this.keys['ControlLeft'] ||
      this.keys['ControlRight'] ||
      this.keys['ShiftLeft'] ||
      this.keys['KeyC']
        ? 1
        : 0;
    return up - down;
  }

  private bind(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('pointerlockchange', this.handlePointerLock);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    this.canvas.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    this.canvas.addEventListener('touchend', this.handleTouchEnd);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('pointerlockchange', this.handlePointerLock);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchmove', this.handleTouchMove);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
    this.exitPointerLock();
  }
}
