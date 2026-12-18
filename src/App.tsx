import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Video,
  Wind,
  X,
  Box,
  Hand,
} from 'lucide-react';
import { ParticleEngine } from './engine/ParticleEngine';
import type {
  AspectPreset,
  BlendStyle,
  EffectMode,
  EngineStats,
  ParticleConfig,
  SampleId,
} from './types';
import { loadImageFile, sampleVisualToParticles } from './utils/imageSampler';
import { exportMediaBlob, exportPngDataUrl } from './utils/fileExporter';
import { createSampleArtworkCanvas, SAMPLE_ARTWORKS } from './utils/sampleArtworks';

function getDefaultParticleCount(): number {
  if (typeof window === 'undefined') return 100_000;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return isMobile ? 60_000 : 100_000;
}

const MODE_OPTIONS: Array<{ id: EffectMode; label: string; icon: React.ReactNode }> = [
  { id: 'assemble', label: '星尘聚拢', icon: <Sparkles size={14} /> },
  { id: 'relief', label: '3D 浮雕', icon: <Box size={14} /> },
  { id: 'repel', label: '指尖星海', icon: <Hand size={14} /> },
  { id: 'dissolve', label: '风沙消散', icon: <Wind size={14} /> },
];

const ASPECT_OPTIONS: Array<{ id: AspectPreset; label: string }> = [
  { id: 'full', label: '全屏' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
  { id: '16:9', label: '16:9' },
];

const DENSITY_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 60_000, label: '6 万' },
  { value: 100_000, label: '10 万' },
  { value: 150_000, label: '15 万' },
];

export default function App() {
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeVisualRef = useRef<{
    element: HTMLImageElement | HTMLCanvasElement;
    name: string;
  } | null>(null);

  const [config, setConfig] = useState<ParticleConfig>(() => ({
    mode: 'assemble',
    aspect: 'full',
    blendStyle: 'stardust',
    targetCount: getDefaultParticleCount(),
    pointSize: 1.8,
    depthStrength: 1.0,
    turbulence: 0.7,
    repelRadius: 1.15,
  }));

  const [activeSample, setActiveSample] = useState<SampleId | 'custom'>('butterfly');
  const [sourceLabel, setSourceLabel] = useState<string>('蓝闪蝶');
  const [stats, setStats] = useState<EngineStats>({ particleCount: 0, fps: 60 });
  const [showTuning, setShowTuning] = useState(false);
  const [hideUi, setHideUi] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [recordingState, setRecordingState] = useState<{
    active: boolean;
    progress: number;
    phase: string;
  }>({ active: false, progress: 0, phase: '' });

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  const applyVisualSource = useCallback(
    (
      element: HTMLImageElement | HTMLCanvasElement,
      name: string,
      targetCount: number,
      replayAssemble = true
    ) => {
      activeVisualRef.current = { element, name };
      const sampled = sampleVisualToParticles(element, targetCount, name);
      engineRef.current?.setParticles(sampled, replayAssemble);
      setSourceLabel(name);
    },
    []
  );

  // Initialize Three.js GPU Particle Engine once
  useEffect(() => {
    const host = stageHostRef.current;
    if (!host) return;

    const engine = new ParticleEngine(host, config, (nextStats) => {
      setStats(nextStats);
    });
    engineRef.current = engine;

    const initialCanvas = createSampleArtworkCanvas('butterfly', 720);
    applyVisualSource(initialCanvas, '蓝闪蝶', config.targetCount, true);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push config updates to WebGL uniforms
  useEffect(() => {
    engineRef.current?.updateConfig(config);
  }, [config]);

  // Resample current image when particle density changes
  const prevDensityRef = useRef(config.targetCount);
  useEffect(() => {
    if (prevDensityRef.current === config.targetCount) return;
    prevDensityRef.current = config.targetCount;
    if (activeVisualRef.current) {
      applyVisualSource(
        activeVisualRef.current.element,
        activeVisualRef.current.name,
        config.targetCount,
        false
      );
    }
  }, [config.targetCount, applyVisualSource]);

  // Viewport tracking for exact aspect-ratio framing
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keyboard shortcut: H to toggle clean fullscreen chrome
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setHideUi((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectSample = useCallback(
    (id: SampleId) => {
      const meta = SAMPLE_ARTWORKS.find((s) => s.id === id);
      const canvas = createSampleArtworkCanvas(id, 720);
      setActiveSample(id);
      applyVisualSource(canvas, meta?.name ?? id, config.targetCount, true);
    },
    [applyVisualSource, config.targetCount]
  );

  const handleImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        showToast('请上传图片文件（JPG / PNG / WebP）');
        return;
      }
      try {
        const img = await loadImageFile(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '') || '我的照片';
        setActiveSample('custom');
        applyVisualSource(img, cleanName, config.targetCount, true);
        setConfig((prev) => ({ ...prev, mode: 'assemble' }));
        showToast(`已将「${cleanName}」化为粒子`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : '图片解析失败');
      }
    },
    [applyVisualSource, config.targetCount, showToast]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleImageFile(file);
    }
    e.target.value = '';
  };

  // Drag-and-drop anywhere on screen
  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter++;
      setIsDragOver(true);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setIsDragOver(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDragOver(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        void handleImageFile(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleImageFile]);

  const handleSaveSnapshot = async () => {
    const dataUrl = engineRef.current?.captureSnapshot();
    if (!dataUrl) return;
    try {
      await exportPngDataUrl(dataUrl, `lumina-${Date.now()}.png`);
      showToast('已保存高清粒子静帧图');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '图片保存失败');
    }
  };

  const handleRecordVideo = async () => {
    if (!engineRef.current || recordingState.active) return;
    setShowTuning(false);
    setRecordingState({ active: true, progress: 0, phase: '星尘聚拢' });
    try {
      const result = await engineRef.current.recordCinematicVideo((progress, phase) => {
        setRecordingState({ active: true, progress, phase });
      });
      await exportMediaBlob(result.blob, `lumina-${Date.now()}.${result.extension}`);
      showToast(`已导出 8 秒高清视频（.${result.extension}）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '视频导出失败');
    } finally {
      setRecordingState({ active: false, progress: 0, phase: '' });
    }
  };

  // Compute stage frame size when user picks 9:16, 1:1, or 16:9
  const frameStyle = useMemo<React.CSSProperties>(() => {
    if (config.aspect === 'full') {
      return { width: '100%', height: '100%' };
    }
    const ratioMap: Record<Exclude<AspectPreset, 'full'>, number> = {
      '9:16': 9 / 16,
      '1:1': 1,
      '16:9': 16 / 9,
    };
    const ratio = ratioMap[config.aspect];
    const maxW = Math.max(240, viewport.w - 64);
    const maxH = Math.max(240, viewport.h - 216);

    let width = maxW;
    let height = width / ratio;
    if (height > maxH) {
      height = maxH;
      width = height * ratio;
    }
    return {
      width: `${Math.round(width)}px`,
      height: `${Math.round(height)}px`,
      marginBottom: '26px',
    };
  }, [config.aspect, viewport]);

  const formattedParticles = useMemo(
    () => stats.particleCount.toLocaleString('en-US'),
    [stats.particleCount]
  );

  return (
    <div className="studio-root">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />

      {/* Fullscreen or exact aspect-ratio WebGL stage */}
      <div
        className={`stage-frame ${config.aspect !== 'full' ? 'framed' : ''}`}
        style={frameStyle}
      >
        <div
          ref={stageHostRef}
          className={`stage-canvas-host ${config.mode === 'repel' ? 'repel-cursor' : ''}`}
        />
      </div>

      {/* Top minimal chrome */}
      <header className={`top-bar ${hideUi || recordingState.active ? 'hidden-ui' : ''}`}>
        <div className="brand-cluster">
          <span className="brand-title">尘光</span>
          <div className="brand-metrics">
            <span>{formattedParticles} 粒子</span>
            <span className="metric-divider" />
            <span>{stats.fps} fps</span>
          </div>
        </div>

        <div className="action-cluster">
          <button
            type="button"
            className="glass-btn primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} />
            <span>换一张图</span>
          </button>

          <button type="button" className="glass-btn" onClick={handleSaveSnapshot} title="保存当前画面">
            <Camera size={14} />
            <span className="btn-label-desktop">存图</span>
          </button>

          <button
            type="button"
            className={`glass-btn ${recordingState.active ? 'recording' : ''}`}
            onClick={handleRecordVideo}
            disabled={recordingState.active}
            title="自动运镜录制 8 秒高清短视频"
          >
            <Video size={14} />
            <span>{recordingState.active ? '录制中' : '录 8 秒视频'}</span>
          </button>

          <button
            type="button"
            className="glass-btn icon-only"
            onClick={() => setHideUi(true)}
            title="隐藏界面（快捷键 H）"
            aria-label="隐藏界面"
          >
            <EyeOff size={15} />
          </button>
        </div>
      </header>

      {/* Restore UI button when user hides chrome */}
      {hideUi && !recordingState.active && (
        <button
          type="button"
          className="glass-btn icon-only restore-ui-btn"
          onClick={() => setHideUi(false)}
          title="显示界面（快捷键 H）"
          aria-label="显示界面"
        >
          <Eye size={15} />
        </button>
      )}

      {/* Live recording banner */}
      {recordingState.active && (
        <div className="recording-banner">
          <span className="record-dot pulsing" />
          <span>{recordingState.phase}</span>
          <div className="record-progress-track">
            <div
              className="record-progress-fill"
              style={{ width: `${Math.round(recordingState.progress * 100)}%` }}
            />
          </div>
          <span style={{ fontVariantNumeric: 'tabular-nums', color: '#98a0ae' }}>
            {(recordingState.progress * 8).toFixed(1)}s / 8.0s
          </span>
        </div>
      )}

      {/* Toast message */}
      {toast && !recordingState.active && <div className="toast-pill">{toast}</div>}

      {/* Tuning drawer popover */}
      {showTuning && !hideUi && !recordingState.active && (
        <aside className="tuning-panel" aria-label="参数调节">
          <div className="panel-header">
            <span className="panel-title">画面与粒子调节</span>
            <button
              type="button"
              className="panel-close"
              onClick={() => setShowTuning(false)}
              aria-label="关闭调节面板"
            >
              <X size={14} />
            </button>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>内置样例</span>
              <span className="control-value">{sourceLabel}</span>
            </div>
            <div className="segmented-row cols-3">
              {SAMPLE_ARTWORKS.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  className={`seg-btn ${activeSample === art.id ? 'active' : ''}`}
                  onClick={() => handleSelectSample(art.id)}
                >
                  {art.name}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>导出画幅</span>
              <span className="control-value">
                {config.aspect === '9:16'
                  ? '抖音 / 小红书竖屏'
                  : config.aspect === 'full'
                    ? '自适应全屏'
                    : config.aspect}
              </span>
            </div>
            <div className="segmented-row cols-4">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`seg-btn ${config.aspect === opt.id ? 'active' : ''}`}
                  onClick={() => setConfig((prev) => ({ ...prev, aspect: opt.id }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>光效质感</span>
            </div>
            <div className="segmented-row cols-2">
              {(
                [
                  { id: 'stardust', label: '星尘辉光' },
                  { id: 'trueColor', label: '真实色彩' },
                ] as Array<{ id: BlendStyle; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`seg-btn ${config.blendStyle === opt.id ? 'active' : ''}`}
                  onClick={() => setConfig((prev) => ({ ...prev, blendStyle: opt.id }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>粒子密度</span>
              <span className="control-value">{formattedParticles}</span>
            </div>
            <div className="segmented-row cols-3">
              {DENSITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${config.targetCount === opt.value ? 'active' : ''}`}
                  onClick={() => setConfig((prev) => ({ ...prev, targetCount: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>粒子尺寸</span>
              <span className="control-value">{config.pointSize.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={4.5}
              step={0.1}
              value={config.pointSize}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, pointSize: parseFloat(e.target.value) }))
              }
              className="range-slider"
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>3D 景深厚度</span>
              <span className="control-value">{config.depthStrength.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.4}
              step={0.1}
              value={config.depthStrength}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, depthStrength: parseFloat(e.target.value) }))
              }
              className="range-slider"
            />
          </div>

          <div className="control-group">
            <div className="control-label-row">
              <span>星尘流动</span>
              <span className="control-value">{config.turbulence.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.0}
              step={0.1}
              value={config.turbulence}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, turbulence: parseFloat(e.target.value) }))
              }
              className="range-slider"
            />
          </div>
        </aside>
      )}

      {/* Bottom floating mode dock */}
      <div className={`bottom-dock-wrap ${hideUi || recordingState.active ? 'hidden-ui' : ''}`}>
        <div className="dock-hint">
          {config.mode === 'repel'
            ? '滑动或按住鼠标拨动星海，滚轮缩放'
            : '拖入任意本地照片即可转化，拖拽可旋转 3D 视角'}
        </div>
        <nav className="bottom-dock" aria-label="特效模式">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`mode-btn ${config.mode === opt.id ? 'active' : ''}`}
              onClick={() => {
                if (opt.id === 'assemble' && config.mode === 'assemble') {
                  engineRef.current?.replayAssemble();
                } else {
                  setConfig((prev) => ({ ...prev, mode: opt.id }));
                }
              }}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}

          <span className="dock-sep" />

          <button
            type="button"
            className="mode-btn"
            onClick={() => engineRef.current?.replayAssemble()}
            title="重播星尘聚拢"
          >
            <RotateCcw size={14} />
          </button>

          <button
            type="button"
            className={`mode-btn ${showTuning ? 'active' : ''}`}
            onClick={() => setShowTuning((v) => !v)}
          >
            <SlidersHorizontal size={14} />
            <span>调节</span>
          </button>
        </nav>
      </div>

      {/* Drag-and-drop overlay */}
      {isDragOver && (
        <div className="drop-overlay">
          <Upload size={34} color="#dce8ff" />
          <div className="drop-overlay-title">松手即化为 10 万颗 3D 粒子</div>
          <div className="drop-overlay-sub">全程浏览器本地处理，照片绝不上传服务器</div>
        </div>
      )}
    </div>
  );
}
