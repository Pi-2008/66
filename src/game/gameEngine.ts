import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioManager } from './audioManager';
import { CityAndObstacleSystem } from './cityAndObstacles';
import { InputController } from './controls';
import {
  createExteriorSleigh,
  createSleighCockpit,
  type SleighCockpitHandles,
} from './models';
import { NeighbourhoodGenerator } from './neighbourhoodGenerator';
import { updatePedestrians } from './pedestrianAI';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import {
  BELL_INTERACT_RADIUS,
  DELIVERY_INTERACT_RADIUS,
  DIFFICULTY_LEVELS,
  FLIGHT_MAX_ALTITUDE,
  FLIGHT_MIN_ALTITUDE,
  GAME_DURATION_SECONDS,
  NEIGHBOURHOOD_LAND_TRIGGER,
  SLEIGH_BOARD_RADIUS,
  type DifficultyLevel,
  type GamePhase,
  type HouseData,
  type HudSnapshot,
  type MinimapSnapshot,
  type NeighbourhoodData,
} from './types';

const BEST_SCORE_KEY = 'santas_midnight_delivery_best_v1';

// Pre-allocated math helpers to avoid per-frame GC
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface SparkleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  life: number;
  maxLife: number;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextures;
  private audio = new AudioManager();
  private input!: InputController;
  private city!: CityAndObstacleSystem;
  private neighbourhoodGen!: NeighbourhoodGenerator;

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;

  // World objects
  private groundMesh!: THREE.Mesh;
  private moonLight!: THREE.DirectionalLight;
  private lightningLight!: THREE.PointLight;
  private cockpit!: SleighCockpitHandles;
  private parkedSleigh!: { group: THREE.Group; bulbMaterials: THREE.MeshStandardMaterial[] };
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowCount = 750;
  private sparkles: SparkleBurst[] = [];

  // Active neighbourhood
  private activeNeighbourhood: NeighbourhoodData | null = null;
  private visitedNeighbourhoodCount = 0;
  private currentCorridorIndex = 0;

  // Game state
  private phase: GamePhase = 'menu';
  private difficultyLevel: DifficultyLevel = 1;
  private timeRemaining = GAME_DURATION_SECONDS;
  private presentsDelivered = 0;
  private timesSpotted = 0;
  private collisions = 0;
  private bestScore = 0;
  private webglError: string | null = null;

  // Player kinematics
  private playerPos = new THREE.Vector3(0, 48, 0);
  private flightVel = new THREE.Vector3(0, 0, 0);
  private sleighBank = 0;
  private sleighPitchTilt = 0;
  private shakeIntensity = 0;
  private slowTimer = 0;
  private collisionCooldown = 0;
  private footstepTimer = 0;
  private walkBobPhase = 0;
  private eyeHeight = 2.1;
  private playerFeetY = 0;
  private verticalVel = 0;
  private isGrounded = true;
  private isCrouching = false;
  private isSprinting = false;
  private stamina = 100;
  private policeChasing = false;
  private caughtByPolice = false;
  private policeSirenTimer = 0;

  // Transitions
  private transitionProgress = 0;
  private transitionStartPos = new THREE.Vector3();
  private transitionEndPos = new THREE.Vector3();
  private transitionStartYaw = 0;
  private transitionEndYaw = 0;
  private transitionStartPitch = 0;
  private transitionEndPitch = 0;

  // Lightning & feedback
  private lightningTimer = 5.5;
  private feedbackFlash: HudSnapshot['feedbackFlash'] = 'none';
  private feedbackMessage: string | null = null;
  private feedbackTimer = 0;

  // Callbacks to React (throttled)
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onMinimapUpdate: (snap: MinimapSnapshot) => void;
  private hudEmitTimer = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onMinimapUpdate: (snap: MinimapSnapshot) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMinimapUpdate = onMinimapUpdate;

    try {
      const saved = window.localStorage.getItem(BEST_SCORE_KEY);
      if (saved) this.bestScore = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      // ignore storage errors
    }

    const ok = this.initThree();
    if (ok) {
      this.setupInitialMenuWorld();
      this.startLoop();
    }
    this.emitHud();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initThree(): boolean {
    this.isSoftwareGl = this.detectSoftwareWebGL();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.webglError = 'WebGL is unavailable in this browser. Please enable hardware acceleration or use a modern browser.';
      return false;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x040814);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x040814, 0.0036);

    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(68, aspect, 0.15, 980);
    this.scene.add(this.camera);

    // Subtle procedural reflection environment for brass, wood, & lacquer without washing out night alleys
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmremGenerator.dispose();

    // Procedural canvas textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Moody midnight ambient rig tuned so wood siding, brick, and bark textures read clearly
    const hemi = new THREE.HemisphereLight(0x28406e, 0x0d1526, 0.42);
    this.scene.add(hemi);

    this.moonLight = new THREE.DirectionalLight(0x88b0e6, 0.52);
    this.moonLight.position.set(120, 190, -140);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.moonLight.shadow.mapSize.set(512, 512);
    this.moonLight.shadow.camera.near = 20;
    this.moonLight.shadow.camera.far = 420;
    const d = 105;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0006;
    this.moonLight.shadow.normalBias = 0.03;
    this.scene.add(this.moonLight);

    // Very soft distant city uplight bounce
    const bounceLight = new THREE.DirectionalLight(0xffa452, 0.1);
    bounceLight.position.set(-40, -25, 40);
    this.scene.add(bounceLight);

    // Dynamic storm lightning flash light
    this.lightningLight = new THREE.PointLight(0xb8d9ff, 0, 560, 1.0);
    this.lightningLight.position.set(0, 110, -140);
    this.scene.add(this.lightningLight);

    // Moon & starfield in midnight sky
    this.buildSkyAndMoon();

    // Vast open-world snow-covered ground plane stretching seamlessly to horizon fog
    const groundGeo = new THREE.PlaneGeometry(3600, 3600);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.snowAlbedo,
      bumpMap: this.textures.snowBump,
      bumpScale: 0.18,
      color: 0x647996,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = 0;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // First-person sleigh cockpit attached to camera (hidden on menu & walking)
    this.cockpit = createSleighCockpit(this.textures);
    this.cockpit.group.visible = false;
    this.camera.add(this.cockpit.group);

    // Exterior parked sleigh (shown in menu diorama & village landing meadow)
    this.parkedSleigh = createExteriorSleigh(this.textures);
    this.scene.add(this.parkedSleigh.group);

    // Distant night city carpet & dynamic obstacles
    this.city = new CityAndObstacleSystem(this.textures);
    this.scene.add(this.city.group);

    // Procedural neighbourhood generator
    this.neighbourhoodGen = new NeighbourhoodGenerator(this.textures);

    // Continuous falling snow particle system
    this.buildSnowParticles();

    // Input controller
    this.input = new InputController(
      canvas,
      () => this.emitHud(),
      () => this.audio.unlock(),
    );

    window.addEventListener('resize', this.handleResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    return true;
  }

  private buildSkyAndMoon(): void {
    // Full glowing Christmas Eve moon
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(18, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xf4f6ff, fog: false }),
    );
    moon.position.set(220, 260, -390);
    this.scene.add(moon);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.snowflakeSprite,
        color: 0xaad0ff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        fog: false,
      }),
    );
    halo.position.copy(moon.position);
    halo.scale.set(140, 140, 1);
    this.scene.add(halo);

    // Starfield dome
    const starCount = 650;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 680;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r + 30;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xe6f0ff,
        size: 2.2,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.8,
        fog: false,
      }),
    );
    this.scene.add(stars);
  }

  private buildSnowParticles(): void {
    this.snowPositions = new Float32Array(this.snowCount * 3);
    for (let i = 0; i < this.snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 140;
      this.snowPositions[i * 3 + 1] = (Math.random() - 0.5) * 80;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.snowflakeSprite,
      color: 0xf0f6ff,
      size: 0.74,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(geo, mat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);
  }

  private setupInitialMenuWorld(): void {
    this.clearNeighbourhood();
    const menuVillage = this.neighbourhoodGen.generate(new THREE.Vector3(0, 0, -28));
    this.activeNeighbourhood = menuVillage;
    this.scene.add(menuVillage.group);

    this.city.populateFlightCorridor(
      new THREE.Vector3(0, 0, 120),
      new THREE.Vector3(0, 0, -320),
      0,
    );

    this.parkedSleigh.group.visible = true;
    this.parkedSleigh.group.position.set(0, 7.5, 4);
    this.parkedSleigh.group.rotation.set(-0.08, 0.45, -0.04);
    this.cockpit.group.visible = false;
    this.phase = 'menu';
    this.input.setActive(false);
  }

  public startGame(level: DifficultyLevel = this.difficultyLevel): void {
    this.difficultyLevel = level;
    this.audio.unlock();
    this.audio.playPhaseTransition(false);

    this.timeRemaining = GAME_DURATION_SECONDS;
    this.presentsDelivered = 0;
    this.visitedNeighbourhoodCount = 0;
    this.currentCorridorIndex = 0;
    this.timesSpotted = 0;
    this.collisions = 0;
    this.flightVel.set(0, 0, 0);
    this.sleighBank = 0;
    this.sleighPitchTilt = 0;
    this.slowTimer = 0;
    this.collisionCooldown = 0;
    this.shakeIntensity = 0;
    this.playerFeetY = 0;
    this.verticalVel = 0;
    this.isGrounded = true;
    this.isSprinting = false;
    this.stamina = 100;
    this.policeChasing = false;
    this.caughtByPolice = false;
    this.policeSirenTimer = 0;
    this.feedbackFlash = 'none';
    this.feedbackMessage = null;

    // Position Santa high above the illuminated city looking north (-Z)
    this.playerPos.set(0, 56, 20);
    this.groundMesh.position.set(0, 0, 0);

    // Spawn first destination neighbourhood ahead through storm & skyscrapers
    this.spawnNextNeighbourhoodAndCorridor(this.playerPos);

    // Face directly toward the first neighbourhood
    if (this.activeNeighbourhood) {
      const dx = this.activeNeighbourhood.center.x - this.playerPos.x;
      const dz = this.activeNeighbourhood.center.z - this.playerPos.z;
      const yaw = Math.atan2(-dx, -dz);
      this.input.setLook(yaw, -0.08);
    }

    this.cockpit.group.visible = true;
    this.parkedSleigh.group.visible = false;
    this.phase = 'flying';
    this.input.setPitchLimits(-0.75, 0.65);
    this.input.setActive(true);
    this.emitHud();
  }

  private clearNeighbourhood(): void {
    if (this.activeNeighbourhood) {
      this.scene.remove(this.activeNeighbourhood.group);
      this.activeNeighbourhood.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.geometry.userData?.shared) {
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m.userData?.shared) m.dispose();
          }
        }
      });
      this.activeNeighbourhood = null;
    }
  }

  private spawnNextNeighbourhoodAndCorridor(fromPos: THREE.Vector3): void {
    this.clearNeighbourhood();
    // Longer, more epic sleigh ride between dense villages (580m - 720m)
    const baseAngle = this.currentCorridorIndex === 0
      ? Math.PI // -Z direction
      : this.input.yaw + (Math.random() - 0.5) * 1.1;
    const dist = 580 + Math.min(this.currentCorridorIndex, 3) * 46;
    const nx = fromPos.x - Math.sin(baseAngle) * dist;
    const nz = fromPos.z - Math.cos(baseAngle) * dist;

    // Keep global ground centered beneath active travel area
    const targetCenter = new THREE.Vector3(nx, 0, nz);
    this.groundMesh.position.set((fromPos.x + nx) * 0.5, 0, (fromPos.z + nz) * 0.5);

    const neighbourhood = this.neighbourhoodGen.generate(
      targetCenter,
      DIFFICULTY_LEVELS[this.difficultyLevel],
    );
    this.activeNeighbourhood = neighbourhood;
    this.scene.add(neighbourhood.group);

    this.city.populateFlightCorridor(fromPos, targetCenter, this.currentCorridorIndex);
    this.currentCorridorIndex++;
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHud();
    return muted;
  }

  private triggerFeedback(
    type: HudSnapshot['feedbackFlash'],
    message: string,
    duration = 1.6,
  ): void {
    this.feedbackFlash = type;
    this.feedbackMessage = message;
    this.feedbackTimer = duration;
    this.emitHud();
  }

  private spawnSparkleBurst(pos: THREE.Vector3): void {
    const count = 42;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y + 0.35;
      positions[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.8 + Math.random() * 4.2;
      velocities[i * 3] = Math.cos(a) * sp;
      velocities[i * 3 + 1] = 2.4 + Math.random() * 4.0;
      velocities[i * 3 + 2] = Math.sin(a) * sp;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.textures.snowflakeSprite,
      color: 0xffde70,
      size: 0.42,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.sparkles.push({ points, velocities, life: 0, maxLife: 1.05 });
  }

  private beginLandingTransition(): void {
    if (!this.activeNeighbourhood) return;
    this.phase = 'landing';
    this.visitedNeighbourhoodCount++;
    this.audio.playPhaseTransition(true);
    this.flightVel.set(0, 0, 0);

    // Park exterior sleigh neatly on the village meadow
    this.parkedSleigh.group.visible = true;
    this.parkedSleigh.group.position.copy(this.activeNeighbourhood.landingPoint);
    this.parkedSleigh.group.rotation.set(0, this.activeNeighbourhood.landingYaw, 0);

    this.transitionProgress = 0;
    this.transitionStartPos.copy(this.playerPos);
    const lp = this.activeNeighbourhood.landingPoint;
    const faceYaw = this.activeNeighbourhood.landingYaw;
    // Step Santa slightly in front of the parked sleigh facing the village houses
    this.transitionEndPos.set(
      lp.x - Math.sin(faceYaw) * 4.8,
      2.1,
      lp.z - Math.cos(faceYaw) * 4.8,
    );
    this.transitionStartYaw = this.input.yaw;
    this.transitionEndYaw = faceYaw;
    this.transitionStartPitch = this.input.pitch;
    this.transitionEndPitch = -0.04;
    this.triggerFeedback('none', `Arriving at ${this.activeNeighbourhood.name}`, 2.2);
  }

  private beginTakeoffTransition(): void {
    if (!this.activeNeighbourhood) return;
    this.phase = 'takeoff';
    const escapedChase = this.policeChasing;
    this.policeChasing = false;
    this.policeSirenTimer = 0;
    this.audio.playPhaseTransition(false);

    const startFrom = this.playerPos.clone();
    this.spawnNextNeighbourhoodAndCorridor(startFrom);
    if (escapedChase) {
      this.triggerFeedback('delivery', 'Escaped the police! On to the next village.', 2.6);
    }

    this.cockpit.group.visible = true;
    this.parkedSleigh.group.visible = false;

    this.transitionProgress = 0;
    this.transitionStartPos.copy(startFrom);
    this.transitionEndPos.set(startFrom.x, 56, startFrom.z);
    this.transitionStartYaw = this.input.yaw;
    const dx = this.activeNeighbourhood!.center.x - startFrom.x;
    const dz = this.activeNeighbourhood!.center.z - startFrom.z;
    this.transitionEndYaw = Math.atan2(-dx, -dz);
    this.transitionStartPitch = this.input.pitch;
    this.transitionEndPitch = -0.08;
    this.triggerFeedback('none', `Next stop: ${this.activeNeighbourhood!.name}`, 2.4);
  }

  private deliverPresent(house: HouseData): void {
    if (house.delivered || !this.activeNeighbourhood) return;
    house.delivered = true;
    this.presentsDelivered++;
    this.audio.playGiftDelivered();

    const gift = this.neighbourhoodGen.spawnDeliveredGift(house);
    this.scene.add(gift); // positioned in world coords
    // Re-attach cleanly to active neighbourhood group so it clears automatically on takeoff
    this.scene.remove(gift);
    gift.position.sub(this.activeNeighbourhood.center);
    this.activeNeighbourhood.group.add(gift);

    if (house.porchLight) {
      house.porchLight.color.setHex(0x34d399);
      house.porchLight.intensity = 5.2;
    }
    house.welcomeMatMat.emissive.setHex(0x22c55e);
    house.welcomeMatMat.emissiveIntensity = 0.42;

    this.spawnSparkleBurst(house.doorPos);

    const allDone = this.activeNeighbourhood.houses.every((h) => h.delivered);
    if (allDone) {
      this.activeNeighbourhood.completed = true;
      this.audio.playNeighbourhoodComplete();
      this.triggerFeedback('delivery', 'All houses delivered! Return to your sleigh.', 3.2);
    } else {
      this.triggerFeedback('delivery', `Present delivered! (${this.presentsDelivered} total)`, 1.5);
    }
  }

  private endSession(): void {
    this.phase = 'results';
    this.input.setActive(false);
    this.audio.playResultsFanfare();
    if (this.presentsDelivered > this.bestScore) {
      this.bestScore = this.presentsDelivered;
      try {
        window.localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }
    this.emitHud();
  }

  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsed += dt;
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 40);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number): void {
    // Twinkle sleigh & house Christmas bulbs
    const twinkleBase = this.elapsed * 3.8;
    const bulbMats = this.cockpit.group.visible
      ? this.cockpit.bulbMaterials
      : this.parkedSleigh.bulbMaterials;
    for (let i = 0; i < bulbMats.length; i++) {
      bulbMats[i].emissiveIntensity = 1.2 + Math.sin(twinkleBase + i * 1.1) * 0.75;
    }
    if (this.activeNeighbourhood) {
      const pulse = this.activeNeighbourhood.lightsToPulse;
      for (let i = 0; i < pulse.length; i++) {
        pulse[i].emissiveIntensity = 1.1 + Math.sin(twinkleBase * 0.8 + i * 1.3) * 0.65;
      }
      // Animate Police Station alternating red & blue rooftop siren (single shared PointLight!)
      const sirenPhase = Math.floor(this.elapsed * 5.2) % 2 === 0;
      const n = this.activeNeighbourhood;
      n.policeSirenRed.emissiveIntensity = sirenPhase ? 3.4 : 0.35;
      n.policeSirenBlue.emissiveIntensity = sirenPhase ? 0.35 : 3.4;
      n.policeLightRed.color.setHex(sirenPhase ? 0xff3030 : 0x3b82f6);
      n.policeLightRed.intensity = 16;

      // Animate newly delivered gifts popping onto porches & swinging rung back-door bells
      for (const h of n.houses) {
        if (h.giftMesh && h.giftAnimProgress < 1) {
          h.giftAnimProgress = Math.min(1, h.giftAnimProgress + dt * 3.4);
          // Elastic pop ease
          const t = h.giftAnimProgress;
          const s = 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.22;
          h.giftMesh.scale.set(s, s, s);
          h.giftMesh.position.y = h.doorPos.y + Math.sin(t * Math.PI) * 0.48;
        }
        if (h.bellRingTimer > 0 && h.bellMesh) {
          h.bellRingTimer = Math.max(0, h.bellRingTimer - dt);
          h.bellMesh.rotation.z = Math.sin(this.elapsed * 32) * 0.14 * Math.min(1, h.bellRingTimer);
          if (h.bellRingTimer <= 0) h.bellMesh.rotation.z = 0;
        }
      }
    }

    // Update clouds & lightning
    this.city.update(dt, this.elapsed);
    this.updateLightning(dt);

    // Update sparkle bursts
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.life += dt;
      const attr = s.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let p = 0; p < arr.length; p += 3) {
        arr[p] += s.velocities[p] * dt;
        arr[p + 1] += s.velocities[p + 1] * dt;
        arr[p + 2] += s.velocities[p + 2] * dt;
        s.velocities[p + 1] -= 7.2 * dt;
      }
      attr.needsUpdate = true;
      (s.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - s.life / s.maxLife);
      if (s.life >= s.maxLife) {
        this.scene.remove(s.points);
        s.points.geometry.dispose();
        (s.points.material as THREE.PointsMaterial).dispose();
        this.sparkles.splice(i, 1);
      }
    }

    // Feedback flash timer
    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
      if (this.feedbackTimer <= 0) {
        this.feedbackFlash = 'none';
        this.feedbackMessage = null;
      }
    }

    // Countdown timer runs continuously throughout all active gameplay phases
    if (
      this.phase === 'flying' ||
      this.phase === 'landing' ||
      this.phase === 'walking' ||
      this.phase === 'takeoff'
    ) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.endSession();
      }
    }

    // Phase updates
    if (this.phase === 'menu' || this.phase === 'results') {
      const orbitA = this.elapsed * 0.16;
      const r = this.phase === 'menu' ? 14.5 : 16.5;
      this.camera.position.set(
        Math.sin(orbitA) * r,
        10.5 + Math.sin(this.elapsed * 0.45) * 1.1,
        Math.cos(orbitA) * r + 2,
      );
      this.camera.lookAt(0, 6.2, -10);
      this.parkedSleigh.group.position.y = 7.2 + Math.sin(this.elapsed * 1.4) * 0.35;
      this.parkedSleigh.group.rotation.z = Math.sin(this.elapsed * 0.9) * 0.035;
      this.audio.updateAtmosphere(dt, this.phase, 0);
    } else if (this.phase === 'flying') {
      this.updateFlying(dt);
    } else if (this.phase === 'landing') {
      this.updateTransition(dt, 'walking');
    } else if (this.phase === 'walking') {
      this.updateWalking(dt);
    } else if (this.phase === 'takeoff') {
      this.updateTransition(dt, 'flying');
    }

    // Update falling snow around the camera
    this.updateSnow(dt);

    // Subtle moon light shadow frustum follows player during walking
    if (this.phase === 'walking' && this.activeNeighbourhood) {
      const c = this.activeNeighbourhood.center;
      this.moonLight.position.set(c.x + 80, 140, c.z - 90);
      this.moonLight.target.position.copy(c);
      this.moonLight.target.updateMatrixWorld();
    }

    // Consume unused interact & jump key edges
    this.input.consumeInteract = false;
    this.input.consumeJump = false;

    // Emit HUD & minimap snapshot at ~10Hz to keep React ultra lightweight
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.1;
      this.emitHud();
      if (this.phase !== 'menu' && this.phase !== 'results') {
        this.emitMinimap();
      }
    }
  }

  private updateLightning(dt: number): void {
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 6.5 + Math.random() * 9.0;
      const cloudPos = this.city.triggerCloudLightning();
      if (cloudPos) {
        this.lightningLight.position.copy(cloudPos);
        this.lightningLight.intensity = 65;
        if (this.phase === 'flying' || this.phase === 'menu') {
          this.audio.playThunder();
        }
      }
    }
    if (this.lightningLight.intensity > 0) {
      this.lightningLight.intensity = Math.max(0, this.lightningLight.intensity - dt * 150);
    }
  }

  private updateSnow(dt: number): void {
    const attr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const windX = this.phase === 'flying' ? -4.5 : -1.1;
    const fallSpeed = this.phase === 'flying' ? 12.5 : 5.8;

    const cx = this.camera.position.x;
    const cy = this.camera.position.y;
    const cz = this.camera.position.z;

    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += windX * dt;
      arr[i + 1] -= fallSpeed * dt;
      arr[i + 2] += 1.4 * dt;

      // Wrap seamlessly inside box around camera
      let dx = arr[i] - cx;
      let dy = arr[i + 1] - cy;
      let dz = arr[i + 2] - cz;
      if (dx > 70) arr[i] -= 140;
      else if (dx < -70) arr[i] += 140;
      if (dy > 40) arr[i + 1] -= 80;
      else if (dy < -40) arr[i + 1] += 80;
      if (dz > 70) arr[i + 2] -= 140;
      else if (dz < -70) arr[i + 2] += 140;
    }
    attr.needsUpdate = true;
  }

  private updateFlying(dt: number): void {
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (this.shakeIntensity > 0) this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);

    const fwdInput = this.input.getForwardInput();
    const strafeInput = this.input.getStrafeInput();
    const vertInput = this.input.getVerticalInput();

    // Forward vector from yaw
    _vec3A.set(-Math.sin(this.input.yaw), 0, -Math.cos(this.input.yaw));
    // Right vector
    _vec3B.set(Math.cos(this.input.yaw), 0, -Math.sin(this.input.yaw));

    const maxSpeed = this.slowTimer > 0 ? 22 : 52;
    // Holding left mouse button acts as throttle so pointing up & clicking flies/climbs smoothly
    const climbThrottle = fwdInput !== 0 ? fwdInput : this.input.mouseDown ? 1 : 0;
    const pitchLift = this.input.mouseDown && this.input.pitch > 0.04 ? Math.sin(this.input.pitch) * 34 : 0;
    const targetVx = (_vec3A.x * climbThrottle + _vec3B.x * strafeInput) * maxSpeed;
    const targetVz = (_vec3A.z * climbThrottle + _vec3B.z * strafeInput) * maxSpeed;
    const targetVy =
      vertInput * 28 +
      (fwdInput > 0 ? Math.sin(this.input.pitch) * 26 : pitchLift);

    // Silky-smooth exponential damping for aerial glide feel
    this.flightVel.x = THREE.MathUtils.damp(this.flightVel.x, targetVx, 3.2, dt);
    this.flightVel.y = THREE.MathUtils.damp(this.flightVel.y, targetVy, 3.6, dt);
    this.flightVel.z = THREE.MathUtils.damp(this.flightVel.z, targetVz, 3.2, dt);

    this.playerPos.addScaledVector(this.flightVel, dt);
    this.playerPos.y = THREE.MathUtils.clamp(
      this.playerPos.y,
      FLIGHT_MIN_ALTITUDE,
      FLIGHT_MAX_ALTITUDE,
    );

    // Check 3D collision against high-rise buildings & storm clouds
    if (this.collisionCooldown <= 0) {
      const hit = this.city.checkSleighCollision(this.playerPos, 3.2);
      if (hit) {
        this.collisions++;
        this.collisionCooldown = 0.85;
        this.slowTimer = 1.4;
        this.shakeIntensity = hit.type === 'building' ? 0.65 : 0.38;
        this.flightVel.multiplyScalar(0.32);
        this.playerPos.add(hit.push);
        this.audio.playCollision(hit.type);
        this.triggerFeedback(
          hit.type === 'building' ? 'hit' : 'cloud',
          hit.type === 'building'
            ? 'Building graze! Sleigh slowed.'
            : 'Storm cloud turbulence! Visibility dropping.',
          1.35,
        );
      }
    }

    // Subtle sleigh banking when strafing & pitch tilt
    const targetBank = -strafeInput * 0.14;
    const targetPitchTilt = fwdInput * 0.045 - vertInput * 0.04;
    this.sleighBank = THREE.MathUtils.damp(this.sleighBank, targetBank, 5.2, dt);
    this.sleighPitchTilt = THREE.MathUtils.damp(this.sleighPitchTilt, targetPitchTilt, 5.0, dt);

    // Hover bob + optional collision camera shake
    const hoverY = Math.sin(this.elapsed * 2.1) * 0.22;
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;

    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + hoverY + shakeY,
      this.playerPos.z,
    );
    _euler.set(this.input.pitch, this.input.yaw, this.sleighBank, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Gentle cockpit follow lag
    this.cockpit.group.position.set(0, Math.sin(this.elapsed * 2.6) * 0.025, 0);
    this.cockpit.group.rotation.set(this.sleighPitchTilt, 0, this.sleighBank * 0.6);

    // Speed-reactive FOV widening
    const speedMag = this.flightVel.length();
    const targetFov = 68 + Math.min(speedMag / 52, 1) * 8;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();
    }

    this.audio.updateAtmosphere(dt, 'flying', speedMag / 52);

    // Check arrival over destination neighbourhood -> smooth landing transition!
    if (this.activeNeighbourhood) {
      const dist = Math.hypot(
        this.playerPos.x - this.activeNeighbourhood.center.x,
        this.playerPos.z - this.activeNeighbourhood.center.z,
      );
      if (dist < NEIGHBOURHOOD_LAND_TRIGGER) {
        this.beginLandingTransition();
      }
    }
  }

  private updateTransition(dt: number, nextPhase: 'walking' | 'flying'): void {
    this.transitionProgress = Math.min(1, this.transitionProgress + dt / 1.45);
    // Smooth cubic ease in-out
    const t = this.transitionProgress;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    this.playerPos.lerpVectors(this.transitionStartPos, this.transitionEndPos, ease);
    const yawDiff = Math.atan2(
      Math.sin(this.transitionEndYaw - this.transitionStartYaw),
      Math.cos(this.transitionEndYaw - this.transitionStartYaw),
    );
    const yaw = this.transitionStartYaw + yawDiff * ease;
    const pitch = THREE.MathUtils.lerp(this.transitionStartPitch, this.transitionEndPitch, ease);

    this.camera.position.copy(this.playerPos);
    _euler.set(pitch, yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    if (nextPhase === 'walking' && t > 0.55) {
      this.cockpit.group.visible = false;
    }

    this.audio.updateAtmosphere(dt, this.phase, 0.35);

    if (this.transitionProgress >= 1) {
      this.phase = nextPhase;
      this.input.setLook(this.transitionEndYaw, this.transitionEndPitch);
      if (nextPhase === 'walking') {
        this.input.setPitchLimits(-0.95, 0.85);
        this.input.resetCrouch();
        this.isCrouching = false;
        this.isSprinting = false;
        this.playerFeetY = 0;
        this.verticalVel = 0;
        this.isGrounded = true;
        this.stamina = 100;
        this.eyeHeight = 2.1;
        this.camera.fov = 68;
        this.camera.updateProjectionMatrix();
        this.cockpit.group.visible = false;
      } else {
        this.input.resetCrouch();
        this.isCrouching = false;
        this.isSprinting = false;
        this.playerFeetY = 0;
        this.verticalVel = 0;
        this.isGrounded = true;
        this.input.setPitchLimits(-0.75, 0.65);
        this.cockpit.group.visible = true;
      }
      this.emitHud();
    }
  }

  private updateWalking(dt: number): void {
    if (!this.activeNeighbourhood) return;

    const fwd = this.input.getForwardInput();
    const strafe = this.input.getStrafeInput();
    const moving = Math.abs(fwd) > 0.01 || Math.abs(strafe) > 0.01;

    // Sprint (Shift) cancels crouch if moving fast; consumes & regenerates stamina
    const wantsSprint = this.input.isSprinting() && moving && this.stamina > 2;
    if (wantsSprint && this.input.crouchToggled) {
      this.input.resetCrouch();
    }
    this.isSprinting = wantsSprint && !this.input.keys['ControlLeft'] && !this.input.keys['ControlRight'];
    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 24);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (moving ? 14 : 26));
    }

    // Santa crouch toggle (C) or hold (Ctrl)
    this.isCrouching = !this.isSprinting && this.input.isCrouching();
    const targetEye = this.isCrouching ? 1.05 : 2.1;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 11.0, dt);

    // Jump physics (Space)
    if (this.input.consumeJump && this.isGrounded) {
      this.verticalVel = 9.0;
      this.isGrounded = false;
      if (this.input.crouchToggled) this.input.resetCrouch();
      this.audio.playJump();
    }
    if (!this.isGrounded) {
      this.verticalVel -= 24.0 * dt;
      this.playerFeetY += this.verticalVel * dt;
      if (this.playerFeetY <= 0) {
        this.playerFeetY = 0;
        this.verticalVel = 0;
        this.isGrounded = true;
        this.audio.playLand();
      }
    }

    _vec3A.set(-Math.sin(this.input.yaw), 0, -Math.cos(this.input.yaw));
    _vec3B.set(Math.cos(this.input.yaw), 0, -Math.sin(this.input.yaw));
    _vec3C
      .set(_vec3A.x * fwd + _vec3B.x * strafe, 0, _vec3A.z * fwd + _vec3B.z * strafe);
    if (_vec3C.lengthSq() > 0) _vec3C.normalize();

    const walkSpeed = this.isCrouching ? 5.8 : this.isSprinting ? 15.2 : 10.4;
    const nextX = this.playerPos.x + _vec3C.x * walkSpeed * dt;
    const nextZ = this.playerPos.z + _vec3C.z * walkSpeed * dt;

    // House & Police Station AABB collisions (NO outer boundary — true open world!)
    let resolvedX = nextX;
    let resolvedZ = nextZ;
    const playerR = 0.85;
    for (const b of this.activeNeighbourhood.colliders) {
      const cx = Math.max(b.minX, Math.min(resolvedX, b.maxX));
      const cz = Math.max(b.minZ, Math.min(resolvedZ, b.maxZ));
      const dx = resolvedX - cx;
      const dz = resolvedZ - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < playerR * playerR) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = playerR - d;
        resolvedX += (dx / d) * push;
        resolvedZ += (dz / d) * push;
      }
    }

    const nc = this.activeNeighbourhood.center;
    this.playerPos.set(resolvedX, this.playerFeetY + this.eyeHeight, resolvedZ);

    // Subtle walk/sprint head-bob + snow crunch footsteps (paused in mid-air)
    if (moving && this.isGrounded) {
      const bobRate = this.isCrouching ? 6.8 : this.isSprinting ? 15.4 : 10.2;
      this.walkBobPhase += dt * bobRate;
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = this.isCrouching ? 0.62 : this.isSprinting ? 0.25 : 0.42;
        this.audio.playFootstep();
      }
    }
    const bobY =
      moving && this.isGrounded
        ? Math.sin(this.walkBobPhase) * (this.isCrouching ? 0.04 : this.isSprinting ? 0.12 : 0.08)
        : 0;

    // Sprint-reactive FOV kick for crisp sense of speed
    const targetFov = this.isSprinting ? 76 : 68;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(this.playerPos.x, this.playerPos.y + bobY, this.playerPos.z);
    _euler.set(this.input.pitch, this.input.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Pedestrian AI & stealth detection (reduced heavily when crouching!)
    const spotted = updatePedestrians(
      this.activeNeighbourhood.pedestrians,
      dt,
      nc,
      this.playerPos,
      this.activeNeighbourhood.colliders,
      true,
      this.isCrouching,
    );
    if (spotted) {
      this.timesSpotted++;
      this.timeRemaining = Math.max(0, this.timeRemaining - 5);
      this.audio.playSpotted();
      this.triggerFeedback('spotted', 'Spotted by a villager! -5 seconds penalty.', 2.1);
      if (this.timeRemaining <= 0) {
        this.endSession();
        return;
      }
    }

    // Shifting red alert zone roaming across the village (speed & size scale by difficulty level)
    const n = this.activeNeighbourhood;
    const diff = DIFFICULTY_LEVELS[this.difficultyLevel];
    const rz = n.redZone;
    rz.shiftTimer -= dt;
    if (rz.shiftTimer <= 0) {
      rz.shiftTimer =
        diff.redZoneShiftMin + Math.random() * (diff.redZoneShiftMax - diff.redZoneShiftMin);
      const angle = Math.random() * Math.PI * 2;
      const dist = 8 + Math.random() * (n.radius - 18);
      rz.targetX = n.center.x + Math.cos(angle) * dist;
      rz.targetZ = n.center.z + Math.sin(angle) * dist;
    }
    rz.x = THREE.MathUtils.lerp(rz.x, rz.targetX, dt * 0.45);
    rz.z = THREE.MathUtils.lerp(rz.z, rz.targetZ, dt * 0.45);

    // Check if Santa stepped inside the shifting red zone -> deploy ALL officers for this level!
    const distToRedZone = Math.hypot(this.playerPos.x - rz.x, this.playerPos.z - rz.z);
    const anyActive = n.policeOfficers.some((o) => o.active);
    if (distToRedZone < rz.radius && !anyActive) {
      for (const officer of n.policeOfficers) {
        officer.active = true;
        officer.group.position.set(
          officer.worldPos.x - nc.x,
          0,
          officer.worldPos.z - nc.z,
        );
        officer.group.visible = true;
      }
      this.policeChasing = true;
      this.policeSirenTimer = 0.05;
      this.audio.playPoliceSirenPulse();
      const count = n.policeOfficers.length;
      this.triggerFeedback(
        'police',
        count > 1
          ? `${count} police spotted you! Sprint to your sleigh!`
          : 'Police spotted you! Run to your sleigh!',
        3.2,
      );
    }

    // Active multi-officer chase (up to 5 officers flanking Santa on Level 5!)
    if (n.policeOfficers.some((o) => o.active)) {
      this.policeSirenTimer -= dt;
      if (this.policeSirenTimer <= 0) {
        this.policeSirenTimer = 1.2;
        this.audio.playPoliceSirenPulse();
      }
      const flashRed = Math.floor(this.elapsed * 7) % 2 === 0;
      const officers = n.policeOfficers;

      for (let oi = 0; oi < officers.length; oi++) {
        const officer = officers[oi];
        if (!officer.active) continue;

        const ownFlash = (flashRed ? oi % 2 === 0 : oi % 2 === 1);
        officer.sirenMat.color.setHex(ownFlash ? 0xff3b3b : 0x3b82f6);
        officer.sirenMat.emissive.setHex(ownFlash ? 0xff2222 : 0x2563eb);

        const toX = this.playerPos.x - officer.worldPos.x;
        const toZ = this.playerPos.z - officer.worldPos.z;
        const distToSanta = Math.hypot(toX, toZ);
        if (distToSanta < 1.8 && this.playerFeetY < 1.2) {
          this.caughtByPolice = true;
          this.policeChasing = false;
          this.endSession();
          return;
        }

        // Gentle officer separation so a squad of 5 fans out naturally instead of overlapping
        let sepX = 0;
        let sepZ = 0;
        for (let oj = 0; oj < officers.length; oj++) {
          if (oi === oj || !officers[oj].active) continue;
          const dx = officer.worldPos.x - officers[oj].worldPos.x;
          const dz = officer.worldPos.z - officers[oj].worldPos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.001 && d < 2.6) {
            const push = (2.6 - d) / 2.6;
            sepX += (dx / d) * push * 2.8;
            sepZ += (dz / d) * push * 2.8;
          }
        }

        const inv = 1 / Math.max(0.001, distToSanta);
        const dirX = toX * inv * officer.speed + sepX;
        const dirZ = toZ * inv * officer.speed + sepZ;
        officer.worldPos.x += dirX * dt;
        officer.worldPos.z += dirZ * dt;
        officer.heading = Math.atan2(dirX, dirZ);
        officer.group.position.set(
          officer.worldPos.x - nc.x,
          0,
          officer.worldPos.z - nc.z,
        );
        officer.group.rotation.y = officer.heading;

        officer.walkPhase += dt * (12.0 + officer.speed * 0.25);
        const swing = Math.sin(officer.walkPhase) * 0.65;
        officer.leftLeg.rotation.x = swing;
        officer.rightLeg.rotation.x = -swing;
        officer.leftArm.rotation.x = -swing * 0.85;
        officer.rightArm.rotation.x = swing * 0.85;
      }
    }

    // Handle E interaction: deliver front door, ring back-door bell distraction, OR escape on sleigh
    if (this.input.consumeInteract) {
      const nearHouse = this.getNearbyUndeliveredHouse();
      if (nearHouse) {
        this.deliverPresent(nearHouse);
      } else {
        const bellHouse = this.getNearbyBackBellHouse();
        if (bellHouse) {
          this.ringBackBell(bellHouse);
        } else if (this.isNearSleigh()) {
          this.beginTakeoffTransition();
        }
      }
    }

    this.audio.updateAtmosphere(dt, 'walking', 0);
  }

  private ringBackBell(house: HouseData): void {
    if (!this.activeNeighbourhood) return;
    house.bellRingTimer = 1.6;
    this.audio.playDoorbell();

    // Attract the nearest pedestrian to inspect the back-door bell spot
    const nc = this.activeNeighbourhood.center;
    let nearestPed = this.activeNeighbourhood.pedestrians[0] ?? null;
    let bestDist = Infinity;
    for (const p of this.activeNeighbourhood.pedestrians) {
      const px = nc.x + p.group.position.x;
      const pz = nc.z + p.group.position.z;
      const d = Math.hypot(px - house.backBellPoint.x, pz - house.backBellPoint.z);
      if (d < bestDist) {
        bestDist = d;
        nearestPed = p;
      }
    }
    if (nearestPed) {
      nearestPed.investigateTarget = house.backBellPoint.clone();
      nearestPed.investigateTimer = 6.5;
    }
    this.triggerFeedback('delivery', 'Bell rung! Villager heading to back door.', 2.1);
  }

  private getNearbyUndeliveredHouse(): HouseData | null {
    if (!this.activeNeighbourhood) return null;
    let best: HouseData | null = null;
    let bestDist = DELIVERY_INTERACT_RADIUS;
    for (const h of this.activeNeighbourhood.houses) {
      if (h.delivered) continue;
      const d = Math.hypot(
        this.playerPos.x - h.deliveryPoint.x,
        this.playerPos.z - h.deliveryPoint.z,
      );
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  private getNearbyBackBellHouse(): HouseData | null {
    if (!this.activeNeighbourhood) return null;
    let best: HouseData | null = null;
    let bestDist = BELL_INTERACT_RADIUS;
    for (const h of this.activeNeighbourhood.houses) {
      if (h.delivered) continue;
      const d = Math.hypot(
        this.playerPos.x - h.backBellPoint.x,
        this.playerPos.z - h.backBellPoint.z,
      );
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  private isNearSleigh(): boolean {
    if (!this.activeNeighbourhood) return false;
    const lp = this.activeNeighbourhood.landingPoint;
    return Math.hypot(this.playerPos.x - lp.x, this.playerPos.z - lp.z) < SLEIGH_BOARD_RADIUS;
  }

  private getCurrentTarget(): { x: number; z: number; label: string; dist: number } {
    if (!this.activeNeighbourhood) {
      return { x: 0, z: 0, label: 'Village', dist: 0 };
    }
    if (this.phase === 'flying' || this.phase === 'takeoff') {
      const c = this.activeNeighbourhood.center;
      return {
        x: c.x,
        z: c.z,
        label: this.activeNeighbourhood.name,
        dist: Math.round(Math.hypot(c.x - this.playerPos.x, c.z - this.playerPos.z)),
      };
    }

    // Walking: if police are chasing, always point straight to the sleigh!
    if (this.policeChasing) {
      const lp = this.activeNeighbourhood.landingPoint;
      return {
        x: lp.x,
        z: lp.z,
        label: 'Escape to Sleigh!',
        dist: Math.round(Math.hypot(lp.x - this.playerPos.x, lp.z - this.playerPos.z)),
      };
    }

    // Walking: point to nearest undelivered house, else back to sleigh
    let nearest: HouseData | null = null;
    let bestDist = Infinity;
    for (const h of this.activeNeighbourhood.houses) {
      if (h.delivered) continue;
      const d = Math.hypot(
        h.deliveryPoint.x - this.playerPos.x,
        h.deliveryPoint.z - this.playerPos.z,
      );
      if (d < bestDist) {
        bestDist = d;
        nearest = h;
      }
    }
    if (nearest) {
      return {
        x: nearest.deliveryPoint.x,
        z: nearest.deliveryPoint.z,
        label: 'Next House',
        dist: Math.round(bestDist),
      };
    }
    const lp = this.activeNeighbourhood.landingPoint;
    return {
      x: lp.x,
      z: lp.z,
      label: 'Return to Sleigh',
      dist: Math.round(Math.hypot(lp.x - this.playerPos.x, lp.z - this.playerPos.z)),
    };
  }

  private emitHud(): void {
    const target = this.getCurrentTarget();
    const n = this.activeNeighbourhood;
    const deliveredHere = n ? n.houses.filter((h) => h.delivered).length : 0;
    const totalHere = n ? n.houses.length : 0;

    let promptText: string | null = null;
    let promptSubtext: string | null = null;
    if (this.phase === 'walking') {
      const nearHouse = this.getNearbyUndeliveredHouse();
      const bellHouse = !nearHouse ? this.getNearbyBackBellHouse() : null;
      if (nearHouse) {
        promptText = 'Press E to deliver present';
        promptSubtext = 'Place gift on the front porch';
      } else if (bellHouse) {
        promptText = 'Press E to ring bell';
        promptSubtext = 'Distract villager away from front door';
      } else if (this.isNearSleigh()) {
        promptText = 'Press E to board sleigh';
        promptSubtext = this.policeChasing
          ? 'Escape the police now!'
          : deliveredHere === totalHere
            ? 'All houses visited — fly to the next village'
            : 'Depart early for another neighbourhood';
      }
    }

    const diff = DIFFICULTY_LEVELS[this.difficultyLevel];
    this.onHudUpdate({
      phase: this.phase,
      difficultyLevel: diff.level,
      difficultyName: diff.name,
      policeCount: diff.policeCount,
      timeRemaining: this.timeRemaining,
      presentsDelivered: this.presentsDelivered,
      neighbourhoodsVisited: this.visitedNeighbourhoodCount,
      neighbourhoodDelivered: deliveredHere,
      neighbourhoodTotal: totalHere,
      neighbourhoodName: n ? n.name : '',
      distanceToTarget: target.dist,
      targetLabel: target.label,
      promptText,
      promptSubtext,
      feedbackFlash: this.feedbackFlash,
      feedbackMessage: this.feedbackMessage,
      speedKmh: Math.round(this.flightVel.length() * 2.4),
      altitudeM: Math.round(this.playerPos.y),
      isCrouching: this.phase === 'walking' && this.isCrouching,
      isSprinting: this.phase === 'walking' && this.isSprinting,
      isJumping: this.phase === 'walking' && !this.isGrounded,
      stamina: Math.round(this.stamina),
      policeChasing: this.policeChasing,
      caughtByPolice: this.caughtByPolice,
      pointerLocked: this.input?.pointerLocked ?? false,
      muted: this.audio.isMuted(),
      timesSpotted: this.timesSpotted,
      collisions: this.collisions,
      bestScore: this.bestScore,
      webglError: this.webglError,
    });
  }

  private emitMinimap(): void {
    const n = this.activeNeighbourhood;
    if (!n) return;
    const target = this.getCurrentTarget();
    const allDelivered = n.houses.every((h) => h.delivered);

    this.onMinimapUpdate({
      phase: this.phase,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.input.yaw,
      targetX: target.x,
      targetZ: target.z,
      targetLabel: target.label,
      distanceToTarget: target.dist,
      neighbourhoodCenterX: n.center.x,
      neighbourhoodCenterZ: n.center.z,
      neighbourhoodRadius: n.radius,
      sleighX: n.landingPoint.x,
      sleighZ: n.landingPoint.z,
      houses: n.houses.map((h) => ({
        x: h.position.x,
        z: h.position.z,
        delivered: h.delivered,
        w: h.box.maxX - h.box.minX,
        d: h.box.maxZ - h.box.minZ,
        rot: h.rotationY,
      })),
      pedestrians: n.pedestrians.map((p) => ({
        x: n.center.x + p.group.position.x,
        z: n.center.z + p.group.position.z,
        heading: p.heading,
        alerted: p.alertTimer > 0,
        investigating: p.investigateTarget !== null,
      })),
      buildings: this.city.highRises.map((b) => ({
        x: b.x,
        z: b.z,
        w: b.width,
        d: b.depth,
      })),
      clouds: this.city.clouds.map((c) => ({
        x: c.position.x,
        z: c.position.z,
        rx: c.radiusX,
        rz: c.radiusZ,
      })),
      policeStation: { x: n.policeStationPos.x, z: n.policeStationPos.z },
      redZone: { x: n.redZone.x, z: n.redZone.z, radius: n.redZone.radius },
      policeOfficers: n.policeOfficers.map((o) => ({
        x: o.worldPos.x,
        z: o.worldPos.z,
        active: o.active,
      })),
      allHousesDelivered: allDelivered,
    });
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    this.startLoop();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    this.input?.dispose();
    this.audio.dispose();
    this.clearNeighbourhood();
    this.city?.dispose();
    this.textures?.dispose();

    if (this.renderer) {
      const c = this.renderer.domElement;
      c.removeEventListener('webglcontextlost', this.handleContextLost);
      c.removeEventListener('webglcontextrestored', this.handleContextRestored);
      this.renderer.dispose();
    }
  }
}
