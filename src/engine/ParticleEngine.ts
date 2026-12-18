import * as THREE from 'three';
import type { BlendStyle, EffectMode, EngineStats, ParticleConfig, SampledParticles } from '../types';
import {
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
  STARFIELD_FRAGMENT_SHADER,
  STARFIELD_VERTEX_SHADER,
} from './particleShaders';

export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  extension: string;
  durationMs: number;
}

export class ParticleEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private points: THREE.Points | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private starfield: THREE.Points | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;

  private config: ParticleConfig;
  private particleCount = 0;
  private subjectWidth = 5.2;
  private subjectHeight = 5.2;

  private rafId = 0;
  private clockStart = performance.now();
  private lastFrameTime = performance.now();
  private fpsFrames = 0;
  private fpsLastReport = performance.now();
  private currentFps = 60;
  private onStats?: (stats: EngineStats) => void;

  // Animation states
  private assembleProgress = 0;
  private assembleStartMs = performance.now();
  private assembleDurationMs = 2400;
  private dissolveProgress = 0;
  private dissolvePhase = 0;

  // Camera orbit & interaction states
  private yaw = 0;
  private pitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private zoomDistance = 6.6;
  private targetZoom = 6.6;

  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerNdc = new THREE.Vector2(99, 99);
  private pointerWorld = new THREE.Vector3(99, 99, 0);
  private pointerStrength = 0;
  private pointerTargetStrength = 0;
  private raycaster = new THREE.Raycaster();
  private interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

  // Cinematic 8s recording override
  private isCinematicRecording = false;
  private cinematicStart = 0;
  private cinematicDuration = 8000;
  private onRecordProgress?: (progress: number, phaseLabel: string) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialConfig: ParticleConfig,
    onStats?: (stats: EngineStats) => void
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.onStats = onStats;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#000000');

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 60);
    this.camera.position.set(0, 0, this.zoomDistance);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';

    container.appendChild(this.renderer.domElement);

    this.initStarfield();
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private initStarfield() {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    let seed = 9001;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const r = 9 + rand() * 18;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi) - 3;
      scales[i] = 0.6 + rand() * 1.4;
      phases[i] = rand();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starMaterial = new THREE.ShaderMaterial({
      vertexShader: STARFIELD_VERTEX_SHADER,
      fragmentShader: STARFIELD_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.starfield = new THREE.Points(geometry, this.starMaterial);
    this.scene.add(this.starfield);
  }

  public setParticles(sampled: SampledParticles, replayAssemble = true) {
    if (this.points) {
      this.scene.remove(this.points);
      this.points.geometry.dispose();
    }
    if (this.material) {
      this.material.dispose();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(sampled.positions, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(sampled.colors, 3));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(sampled.randoms, 4));
    geometry.setAttribute('aLuma', new THREE.BufferAttribute(sampled.lumas, 1));

    const isStardust = this.config.blendStyle === 'stardust';
    this.material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: replayAssemble ? 0 : 1 },
        uDissolve: { value: 0 },
        uDepth: { value: this.config.depthStrength },
        uPointSize: { value: this.config.pointSize },
        uTurbulence: { value: this.config.turbulence },
        uPointer: { value: new THREE.Vector3(99, 99, 0) },
        uPointerStrength: { value: 0 },
        uRepelRadius: { value: this.config.repelRadius },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uGlowBoost: { value: isStardust ? 1.0 : 0.2 },
      },
      transparent: true,
      depthWrite: false,
      blending: isStardust ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.scene.add(this.points);

    this.particleCount = sampled.count;
    this.subjectWidth = sampled.width;
    this.subjectHeight = sampled.height;

    this.fitCameraToSubject();

    if (replayAssemble) {
      this.assembleProgress = 0;
      this.assembleStartMs = performance.now();
      this.dissolveProgress = 0;
    } else {
      this.assembleProgress = 1;
    }

    this.onStats?.({ particleCount: this.particleCount, fps: this.currentFps });
  }

  private fitCameraToSubject() {
    const aspect = Math.max(0.35, this.camera.aspect);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

    const padding = aspect < 0.75 ? 1.32 : 1.38;
    const distV = (this.subjectHeight * padding) / (2 * Math.tan(vFovRad / 2));
    const distH = (this.subjectWidth * padding) / (2 * Math.tan(hFovRad / 2));

    this.targetZoom = Math.min(14, Math.max(4.6, Math.max(distV, distH)));
    if (Math.abs(this.zoomDistance - this.targetZoom) > 3) {
      this.zoomDistance = this.targetZoom;
    }
  }

  public updateConfig(next: Partial<ParticleConfig>) {
    const prevMode = this.config.mode;
    const prevBlend = this.config.blendStyle;
    this.config = { ...this.config, ...next };

    if (next.mode && next.mode !== prevMode) {
      this.applyModeTransition(next.mode);
    }

    if (this.material) {
      this.material.uniforms.uDepth.value = this.config.depthStrength;
      this.material.uniforms.uPointSize.value = this.config.pointSize;
      this.material.uniforms.uTurbulence.value = this.config.turbulence;
      this.material.uniforms.uRepelRadius.value = this.config.repelRadius;

      if (next.blendStyle && next.blendStyle !== prevBlend) {
        this.applyBlendStyle(next.blendStyle);
      }
    }
  }

  private applyBlendStyle(style: BlendStyle) {
    if (!this.material) return;
    const isStardust = style === 'stardust';
    this.material.blending = isStardust ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.material.uniforms.uGlowBoost.value = isStardust ? 1.0 : 0.2;
    this.material.needsUpdate = true;
  }

  private applyModeTransition(mode: EffectMode) {
    if (mode === 'assemble') {
      this.assembleProgress = 0;
      this.assembleStartMs = performance.now();
      this.dissolveProgress = 0;
      this.targetYaw = 0;
      this.targetPitch = 0;
    } else if (mode === 'relief') {
      this.assembleProgress = 1;
      this.dissolveProgress = 0;
      this.targetYaw = 0.36;
      this.targetPitch = 0.08;
    } else if (mode === 'repel') {
      this.assembleProgress = 1;
      this.dissolveProgress = 0;
      this.targetYaw = 0;
      this.targetPitch = 0;
    } else if (mode === 'dissolve') {
      this.assembleProgress = 1;
      this.dissolvePhase = 0;
      this.targetYaw = 0.14;
      this.targetPitch = -0.04;
    }
  }

  public replayAssemble() {
    this.assembleProgress = 0;
    this.assembleStartMs = performance.now();
    this.dissolveProgress = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
  }

  public captureSnapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png', 1.0);
  }

  public async recordCinematicVideo(
    onProgress?: (progress: number, phaseLabel: string) => void
  ): Promise<RecordingResult> {
    if (this.isCinematicRecording) {
      throw new Error('正在录制中，请稍候');
    }
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('当前浏览器不支持原生视频录制，请使用新版 Chrome / Edge / Safari');
    }

    const canvas = this.renderer.domElement;
    const stream = canvas.captureStream(60);

    const candidateMimes = [
      { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp9', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' },
    ];

    const chosen =
      candidateMimes.find((c) => MediaRecorder.isTypeSupported(c.mime)) ?? {
        mime: '',
        ext: 'webm',
      };

    const recorder = chosen.mime
      ? new MediaRecorder(stream, {
          mimeType: chosen.mime,
          videoBitsPerSecond: 12_000_000,
        })
      : new MediaRecorder(stream, { videoBitsPerSecond: 10_000_000 });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const savedMode = this.config.mode;
    this.isCinematicRecording = true;
    this.cinematicStart = performance.now();
    this.cinematicDuration = 8000;
    this.onRecordProgress = onProgress;

    const stopped = new Promise<RecordingResult>((resolve, reject) => {
      recorder.onstop = () => {
        this.isCinematicRecording = false;
        this.onRecordProgress = undefined;
        this.applyModeTransition(savedMode);
        const finalMime = chosen.mime || recorder.mimeType || 'video/webm';
        const blob = new Blob(chunks, { type: finalMime });
        resolve({
          blob,
          mimeType: finalMime,
          extension: finalMime.includes('mp4') ? 'mp4' : chosen.ext,
          durationMs: this.cinematicDuration,
        });
      };
      recorder.onerror = () => {
        this.isCinematicRecording = false;
        this.onRecordProgress = undefined;
        reject(new Error('视频录制过程异常中断'));
      };
    });

    recorder.start(100);

    window.setTimeout(() => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      stream.getTracks().forEach((t) => t.stop());
    }, this.cinematicDuration);

    return stopped;
  }

  private handleResize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    if (this.material) {
      this.material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    }
    if (this.starMaterial) {
      this.starMaterial.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    }
    this.fitCameraToSubject();
  }

  private updatePointerFromEvent(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.interactionPlane, this.pointerWorld);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.updatePointerFromEvent(e.clientX, e.clientY);
    this.pointerTargetStrength = this.config.mode === 'repel' ? 1.85 : 0.7;
  };

  private onPointerMove = (e: PointerEvent) => {
    this.updatePointerFromEvent(e.clientX, e.clientY);
    if (this.config.mode === 'repel') {
      this.pointerTargetStrength = this.isDragging ? 1.95 : 1.15;
    } else {
      this.pointerTargetStrength = this.isDragging ? 0.35 : 0.52;
      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.targetYaw = THREE.MathUtils.clamp(this.targetYaw + dx * 0.0065, -1.15, 1.15);
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0055, -0.75, 0.75);
      }
    }
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerUp = () => {
    this.isDragging = false;
    if (this.config.mode !== 'repel') {
      this.pointerTargetStrength = 0;
    }
  };

  private onPointerLeave = () => {
    this.isDragging = false;
    this.pointerTargetStrength = 0;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + e.deltaY * 0.0035, 3.2, 14.5);
  };

  private bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', this.onPointerLeave);
    el.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private animate = () => {
    this.rafId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const elapsed = (now - this.clockStart) / 1000;

    // FPS telemetry
    this.fpsFrames++;
    if (now - this.fpsLastReport >= 500) {
      this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastReport));
      this.fpsFrames = 0;
      this.fpsLastReport = now;
      this.onStats?.({ particleCount: this.particleCount, fps: this.currentFps });
    }

    let renderAssemble = this.assembleProgress;
    let renderDissolve = this.dissolveProgress;

    if (this.isCinematicRecording) {
      const t = Math.min(1, (now - this.cinematicStart) / this.cinematicDuration);
      if (t < 0.36) {
        // 0.0s - 2.88s: Spiral stardust assembly + camera push-in
        const p = t / 0.36;
        renderAssemble = p;
        renderDissolve = 0;
        this.targetYaw = (1 - p) * -0.45;
        this.targetPitch = (1 - p) * 0.14;
        this.zoomDistance = this.targetZoom * (1.28 - 0.28 * p);
        this.onRecordProgress?.(t, '星尘聚拢');
      } else if (t < 0.74) {
        // 2.88s - 5.92s: Sculpted 3D orbit showcase
        const p = (t - 0.36) / 0.38;
        renderAssemble = 1;
        renderDissolve = 0;
        this.targetYaw = Math.sin(p * Math.PI * 1.15) * 0.44;
        this.targetPitch = Math.sin(p * Math.PI * 2.0) * 0.08;
        this.zoomDistance = this.targetZoom * (1.0 - 0.06 * Math.sin(p * Math.PI));
        this.onRecordProgress?.(t, '3D 环绕运镜');
      } else {
        // 5.92s - 8.0s: Dramatic wind stardust dissolve
        const p = (t - 0.74) / 0.26;
        renderAssemble = 1;
        renderDissolve = p * p;
        this.targetYaw = 0.28 + p * 0.26;
        this.targetPitch = -0.05 * p;
        this.zoomDistance = this.targetZoom * (1.0 + 0.12 * p);
        this.onRecordProgress?.(t, '流光消散');
      }
      this.pointerStrength = 0;
    } else {
      // Normal interactive modes (wall-clock assembly so duration stays exact at any FPS)
      if (this.assembleProgress < 1) {
        this.assembleProgress = Math.min(1, (now - this.assembleStartMs) / this.assembleDurationMs);
      }
      renderAssemble = this.assembleProgress;

      if (this.config.mode === 'dissolve') {
        this.dissolvePhase += dt * 0.46;
        // Smooth hold-dissolve-reappear breathing cycle
        const wave = (Math.sin(this.dissolvePhase - Math.PI * 0.5) + 1) * 0.5;
        this.dissolveProgress = Math.pow(wave, 1.35) * 0.92;
      } else {
        this.dissolveProgress = THREE.MathUtils.lerp(this.dissolveProgress, 0, Math.min(1, dt * 4.5));
      }
      renderDissolve = this.dissolveProgress;

      if (this.config.mode === 'relief' && !this.isDragging) {
        this.targetYaw = Math.sin(elapsed * 0.48) * 0.46;
        this.targetPitch = Math.cos(elapsed * 0.34) * 0.12;
      } else if (this.config.mode === 'assemble' && !this.isDragging) {
        this.targetYaw = Math.sin(elapsed * 0.26) * 0.12;
        this.targetPitch = Math.cos(elapsed * 0.22) * 0.05;
      }

      // Natural decay of pointer repulsion strength
      this.pointerStrength = THREE.MathUtils.lerp(
        this.pointerStrength,
        this.pointerTargetStrength,
        Math.min(1, dt * 9)
      );
      if (!this.isDragging) {
        this.pointerTargetStrength = THREE.MathUtils.lerp(
          this.pointerTargetStrength,
          0,
          Math.min(1, dt * 2.2)
        );
      }
      this.zoomDistance = THREE.MathUtils.lerp(this.zoomDistance, this.targetZoom, Math.min(1, dt * 6));
    }

    // Smooth camera spherical interpolation
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, Math.min(1, dt * 5.2));
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, Math.min(1, dt * 5.2));

    this.camera.position.x = Math.sin(this.yaw) * Math.cos(this.pitch) * this.zoomDistance;
    this.camera.position.y = Math.sin(this.pitch) * this.zoomDistance;
    this.camera.position.z = Math.cos(this.yaw) * Math.cos(this.pitch) * this.zoomDistance;
    this.camera.lookAt(0, 0, 0);

    if (this.material) {
      const u = this.material.uniforms;
      u.uTime.value = elapsed;
      u.uAssemble.value = renderAssemble;
      u.uDissolve.value = renderDissolve;
      u.uPointer.value.copy(this.pointerWorld);
      u.uPointerStrength.value = this.pointerStrength;
    }

    if (this.starMaterial && this.starfield) {
      this.starMaterial.uniforms.uTime.value = elapsed;
      this.starfield.rotation.y = elapsed * 0.015;
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    el.removeEventListener('wheel', this.onWheel);

    if (this.points) {
      this.points.geometry.dispose();
    }
    if (this.material) {
      this.material.dispose();
    }
    if (this.starfield) {
      this.starfield.geometry.dispose();
    }
    if (this.starMaterial) {
      this.starMaterial.dispose();
    }
    this.renderer.dispose();
    if (el.parentNode === this.container) {
      this.container.removeChild(el);
    }
  }
}
