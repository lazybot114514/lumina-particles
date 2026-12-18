export type EffectMode = 'assemble' | 'relief' | 'repel' | 'dissolve';

export type AspectPreset = 'full' | '9:16' | '1:1' | '16:9';

export type BlendStyle = 'trueColor' | 'stardust';

export type SampleId = 'butterfly' | 'eclipse' | 'mountain';

export interface ParticleConfig {
  mode: EffectMode;
  aspect: AspectPreset;
  blendStyle: BlendStyle;
  targetCount: number;
  pointSize: number;
  depthStrength: number;
  turbulence: number;
  repelRadius: number;
}

export interface SampledParticles {
  positions: Float32Array;
  colors: Float32Array;
  randoms: Float32Array;
  lumas: Float32Array;
  count: number;
  width: number;
  height: number;
  sourceName: string;
}

export interface EngineStats {
  particleCount: number;
  fps: number;
}
