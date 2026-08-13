'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Video,
  Wand2,
  Copy,
  Check,
  Clock,
  Film,
  Image as ImageIcon,
  Mic,
  Layers,
  ChevronRight,
  Download,
  Monitor,
  Smartphone,
  Volume2,
  Play,
  Pause,
  Music,
  PenTool,
  Zap,
  FolderOpen,
  Menu,
  X,
  ArrowRight,
  RefreshCw,
  Hash,
  FileText,
  Timer,
  Clapperboard,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RotateCcw
} from 'lucide-react';
import { ProjectPackage, Scene } from '@/types/video';

/* ------------------------ Constants ------------------------ */

const STYLE_PRESETS = [
  { id: 'Stickman Explainer', label: 'Stickman Explainer', icon: '✏️' },
  { id: 'Tech Breakdown', label: 'Tech Breakdown', icon: '⚡' },
  { id: 'Storytelling', label: 'Dramatic Story', icon: '🎬' },
  { id: 'Dark Comedy', label: 'Dark Comedy', icon: '😈' },
];

const TTS_VOICES = [
  { id: 'Puck', label: 'Puck', desc: 'Energetic · Male', color: '#7c5cfc' },
  { id: 'Kore', label: 'Kore', desc: 'Clear · Female', color: '#f43f7a' },
  { id: 'Charon', label: 'Charon', desc: 'Deep · Dramatic', color: '#f59e0b' },
  { id: 'Fenrir', label: 'Fenrir', desc: 'Authoritative · Male', color: '#10b981' },
  { id: 'Aoede', label: 'Aoede', desc: 'Warm · Female', color: '#ec4899' },
];

const DURATIONS = [
  { value: 30, label: '30s', desc: 'Short' },
  { value: 60, label: '60s', desc: 'Medium' },
  { value: 90, label: '90s', desc: 'Extended' },
];

export function getDynamicSceneCount(durationSeconds: number, density: 'low' | 'medium' | 'high' | 'max'): number {
  switch (density) {
    case 'low':
      return Math.max(2, Math.round(durationSeconds / 10)); // ~10s per scene
    case 'medium':
      return Math.max(3, Math.round(durationSeconds / 6));  // ~6s per scene
    case 'high':
      return Math.max(4, Math.round(durationSeconds / 4));  // ~4s per scene
    case 'max':
      return Math.max(5, Math.round(durationSeconds / 2.5)); // ~2.5s per scene
  }
}

const DENSITY_PRESETS: { id: 'low' | 'medium' | 'high' | 'max'; label: string; bars: number; color: string; pacing: string }[] = [
  { id: 'low', label: 'Low', bars: 1, color: '#3b82f6', pacing: 'Concise (~10s / scene)' },
  { id: 'medium', label: 'Medium', bars: 2, color: '#10b981', pacing: 'Balanced (~6s / scene)' },
  { id: 'high', label: 'High', bars: 3, color: '#f59e0b', pacing: 'Detailed (~4s / scene)' },
  { id: 'max', label: 'Max', bars: 4, color: '#ef4444', pacing: 'Granular (~2.5s / scene)' },
];

type ActiveTab = 'create' | 'voiceover' | 'render';

/* ------------------------ Helper Utilities ------------------------ */

function compressImageDataUrl(dataUrl: string, maxDimension = 1280, quality = 0.8): Promise<string> {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.includes('image/svg+xml') || dataUrl.length < 50000) {
      resolve(dataUrl);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve(compressedDataUrl.length < dataUrl.length ? compressedDataUrl : dataUrl);
    };

    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/* ------------------------ Component ------------------------ */

export default function Home() {
  /* - Form State - */
  const [topic, setTopic] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('Stickman Explainer');
  const [targetDuration, setTargetDuration] = useState(30);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [sceneMode, setSceneMode] = useState<'default' | 'custom'>('default');
  const [sceneDensity, setSceneDensity] = useState<'low' | 'medium' | 'high' | 'max'>('medium');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState('');

  /* - Project State - */
  const [activeProject, setActiveProject] = useState<ProjectPackage | null>(null);
  const [projectHistory, setProjectHistory] = useState<ProjectPackage[]>([]);
  const [copiedSceneId, setCopiedSceneId] = useState<number | null>(null);
  const [copiedAllPrompts, setCopiedAllPrompts] = useState(false);

  /* - TTS & Groq Whisper State - */
  const [selectedVoice, setSelectedVoice] = useState('Puck');
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);

  /* - Google Flow ZAPI FLOW CDP Automation State - */
  const [imageEngineProvider, setImageEngineProvider] = useState<'gemini' | 'zapi-flow'>('gemini');
  const [isAutomatingZapiFlow, setIsAutomatingZapiFlow] = useState(false);
  const [zapiFlowLogMessage, setZapiFlowLogMessage] = useState('');
  const [voiceoverAudioUrl, setVoiceoverAudioUrl] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isGeneratingTimestamps, setIsGeneratingTimestamps] = useState(false);
  const [formattedTimestampsText, setFormattedTimestampsText] = useState<string | null>(null);
  const [wordTimestampsList, setWordTimestampsList] = useState<any[]>([]);
  const [copiedTimestamps, setCopiedTimestamps] = useState(false);

  /* - FFmpeg Video Rendering State - */
  const [isRenderingVideo, setIsRenderingVideo] = useState(false);
  const [renderStatusMessage, setRenderStatusMessage] = useState('');
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  /* - Custom Image Upload & AI Matcher State - */
  const [isMatchingImages, setIsMatchingImages] = useState(false);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  /* - UI State - */
  const [activeTab, setActiveTab] = useState<ActiveTab>('create');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /* - Effects - */
  useEffect(() => { fetchHistory(); }, []);

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.projects) setProjectHistory(data.projects);
    } catch (err) {
      console.error('Failed to load project history:', err);
    }
  };

  /* - Handlers - */
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setIsGenerating(true);
    setGenerationStep('Initializing Gemini script engine...');
    setVoiceoverAudioUrl(null);
    setFormattedTimestampsText(null);
    setWordTimestampsList([]);
    setRenderedVideoUrl(null);

    try {
      setGenerationStep('Generating script & 2D doodle prompts...');
      const calculatedSceneCount = sceneMode === 'custom' ? getDynamicSceneCount(targetDuration, sceneDensity) : undefined;

      const response = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          style: selectedStyle,
          target_duration_seconds: targetDuration,
          aspect_ratio: aspectRatio,
          scene_count: calculatedSceneCount,
          scene_density: sceneMode === 'custom' ? sceneDensity : undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData?.details || errorData?.error || 'Generation failed');
      }

      setGenerationStep('Structuring output...');
      const project: ProjectPackage = await response.json();
      setActiveProject(project);
      fetchHistory();
    } catch (err: any) {
      console.error(err);
      alert(`Error: ${err?.message || 'Generation failed'}`);
    } finally {
      setIsGenerating(false);
      setGenerationStep('');
    }
  };

  /* --- Custom Scene Image Handlers --- */
  const handleSingleImageUpload = (sceneIdx: number, file: File | undefined) => {
    if (!file || !activeProject) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const rawBase64 = e.target?.result as string;
      const base64 = await compressImageDataUrl(rawBase64, 1280, 0.8);
      setActiveProject((prev: any) => {
        if (!prev) return null;
        const updatedScenes = [...prev.scenes];
        updatedScenes[sceneIdx] = {
          ...updatedScenes[sceneIdx],
          custom_image: base64,
          image_data_url: base64
        };
        return { ...prev, scenes: updatedScenes };
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveSingleImage = (sceneIdx: number) => {
    if (!activeProject) return;
    setActiveProject((prev: any) => {
      if (!prev) return null;
      const updatedScenes = [...prev.scenes];
      delete updatedScenes[sceneIdx].custom_image;
      delete updatedScenes[sceneIdx].image_data_url;
      return { ...prev, scenes: updatedScenes };
    });
  };

  const handleBatchUploadAndAIMatch = async (files: FileList | null) => {
    if (!files || files.length === 0 || !activeProject) return;
    setIsMatchingImages(true);

    try {
      const fileList = Array.from(files).sort((a, b) => {
        const numA = parseInt(a.name.match(/\d+/)?.[0] || '0', 10);
        const numB = parseInt(b.name.match(/\d+/)?.[0] || '0', 10);
        return numA - numB;
      });

      const filePromises = fileList.map((file, idx) => {
        return new Promise<{ id: string; name: string; base64: string }>((resolve) => {
          const reader = new FileReader();
          reader.onload = async (e) => {
            const rawBase64 = e.target?.result as string;
            const compressedBase64 = await compressImageDataUrl(rawBase64, 1280, 0.8);
            resolve({
              id: `file_${idx}_${file.name}`,
              name: file.name,
              base64: compressedBase64
            });
          };
          reader.readAsDataURL(file);
        });
      });

      const imagePayloads = await Promise.all(filePromises);

      const scenesPayload = activeProject.scenes.map((s: any, idx: number) => ({
        id: idx,
        prompt: s.image_prompt?.positive_prompt || s.visual_description,
        script: s.narration_text
      }));

      const response = await fetch('/api/match-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: imagePayloads,
          scenes: scenesPayload
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.details || err.error || 'AI Matching failed');
      }

      const data = await response.json();
      if (data.matches && Array.isArray(data.matches)) {
        setActiveProject((prev: any) => {
          if (!prev) return null;
          const updatedScenes = [...prev.scenes];
          data.matches.forEach((m: any) => {
            if (m.scene_index >= 0 && m.scene_index < updatedScenes.length) {
              updatedScenes[m.scene_index] = {
                ...updatedScenes[m.scene_index],
                custom_image: m.image_url,
                image_data_url: m.image_url
              };
            }
          });
          return { ...prev, scenes: updatedScenes };
        });
        alert(`Successfully assigned ${data.matches.length} images to your video scenes using the numbering system!`);
      }
    } catch (err: any) {
      console.error(err);
      alert(`Batch Matcher Error: ${err.message || 'Image matching failed'}`);
    } finally {
      setIsMatchingImages(false);
    }
  };

  /* - Trigger ZAPI FLOW CDP Automation - */
  const handleTriggerZapiFlowAutomation = async (scenesToAutomate?: any[]) => {
    const targetScenes = scenesToAutomate || activeProject?.scenes;
    if (!targetScenes || targetScenes.length === 0) return;

    setIsAutomatingZapiFlow(true);
    setZapiFlowLogMessage('Connecting to Chrome CDP Port 9222...');

    try {
      const prompts = targetScenes.map((s: any) =>
        s.image_prompt?.positive_prompt || s.visual_description || s.narration_text
      );

      const res = await fetch('/api/automate-zapi-flow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompts, port: 9222 })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to inject prompts into ZAPI FLOW');

      setZapiFlowLogMessage(`✅ ${data.promptsInjectedCount} prompts injected into ZAPI FLOW Side Panel! Watching Downloads folder...`);

      // Start Folder Watcher Polling
      startFolderWatcherPolling();
    } catch (err: any) {
      console.error('ZAPI FLOW Automation Error:', err);
      setZapiFlowLogMessage(`⚠️ ${err.message || 'Ensure Chrome is running with --remote-debugging-port=9222'}`);
    } finally {
      setIsAutomatingZapiFlow(false);
    }
  };

  /* - Folder Watcher Polling - */
  const startFolderWatcherPolling = () => {
    const startTime = Date.now() - 5000; // Watch images created in last 5s
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sync-downloads?since=${startTime}`);
        const data = await res.json();
        if (data.images && Array.isArray(data.images) && data.images.length > 0) {
          // Bind downloaded images to scenes chronologically
          setActiveProject((prev: any) => {
            if (!prev) return null;
            const updatedScenes = [...prev.scenes];
            data.images.forEach((img: any, idx: number) => {
              if (idx < updatedScenes.length) {
                updatedScenes[idx] = {
                  ...updatedScenes[idx],
                  custom_image: img.base64Url,
                  image_data_url: img.base64Url
                };
              }
            });
            return { ...prev, scenes: updatedScenes };
          });
        }
      } catch (err) {
        console.error('Folder Watcher Poll Error:', err);
      }
    }, 3000);

    // Stop polling after 3 minutes
    setTimeout(() => clearInterval(interval), 180000);
  };

  const handleGenerateVoiceover = async () => {
    if (!activeProject?.full_narration) return;
    setIsGeneratingVoice(true);
    setVoiceoverAudioUrl(null);
    setFormattedTimestampsText(null);
    setWordTimestampsList([]);
    setRenderedVideoUrl(null);

    try {
      const response = await fetch('/api/generate-voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeProject.full_narration,
          voice: selectedVoice,
          model: 'gemini-3.1-flash-tts-preview',
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.details || errData?.error || 'TTS generation failed');
      }

      const data = await response.json();
      if (data.audio_url) setVoiceoverAudioUrl(data.audio_url);
    } catch (err: any) {
      console.error(err);
      alert(`TTS Error: ${err?.message || 'Voiceover generation failed'}`);
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleGenerateTimestamps = async () => {
    if (!voiceoverAudioUrl) {
      alert('Please generate voiceover audio first!');
      return;
    }

    setIsGeneratingTimestamps(true);

    try {
      const response = await fetch('/api/generate-timestamps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audio_base64: voiceoverAudioUrl
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.details || errData?.error || 'Timestamp calculation failed');
      }

      const data = await response.json();
      if (data.text_formatted) {
        setFormattedTimestampsText(data.text_formatted);
        setWordTimestampsList(data.words || []);
      }
    } catch (err: any) {
      console.error(err);
      alert(`Groq Whisper Error: ${err?.message || 'Timestamp calculation failed'}`);
    } finally {
      setIsGeneratingTimestamps(false);
    }
  };

  const handleRenderVideo = async () => {
    if (!activeProject) return;
    if (!voiceoverAudioUrl) {
      alert('Please generate TTS voiceover audio first before rendering video!');
      return;
    }

    setIsRenderingVideo(true);
    setRenderStatusMessage('Optimizing & compressing scene images...');

    try {
      // Downscale and compress all scene images to stay within Vercel's 4.5MB payload limit
      const compressedScenes = await Promise.all(
        activeProject.scenes.map(async (scene: any) => {
          const rawImg = scene.custom_image || scene.image_data_url;
          if (rawImg && rawImg.startsWith('data:image/')) {
            const compressed = await compressImageDataUrl(rawImg, 1280, 0.8);
            return {
              ...scene,
              custom_image: compressed,
              image_data_url: compressed
            };
          }
          return scene;
        })
      );

      setRenderStatusMessage('Executing FFmpeg 1080p video rendering engine...');
      const response = await fetch('/api/render-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: activeProject.id,
          title: activeProject.title,
          aspect_ratio: aspectRatio,
          audio_base64: voiceoverAudioUrl,
          scenes: compressedScenes,
          word_timestamps: wordTimestampsList
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.details || errData?.error || 'FFmpeg Video Rendering failed');
      }

      const result = await response.json();
      if (result.video_url) {
        setRenderedVideoUrl(result.video_url);
      }
      if (result.aligned_scenes && Array.isArray(result.aligned_scenes)) {
        setActiveProject((prev: any) => (prev ? { ...prev, scenes: result.aligned_scenes } : null));
      }
    } catch (err: any) {
      console.error(err);
      alert(`Video Render Error: ${err?.message || 'FFmpeg video rendering failed'}`);
    } finally {
      setIsRenderingVideo(false);
      setRenderStatusMessage('');
    }
  };

  const togglePlayAudio = () => {
    if (!audioRef.current) return;
    if (isPlayingAudio) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  const downloadVoiceoverWav = () => {
    if (!voiceoverAudioUrl || !activeProject) return;
    const link = document.createElement('a');
    link.href = voiceoverAudioUrl;
    link.download = `voiceover_${selectedVoice}_${activeProject.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadRenderedVideoMp4 = () => {
    if (!renderedVideoUrl || !activeProject) return;
    const link = document.createElement('a');
    link.href = renderedVideoUrl;
    link.download = `explainer_video_${activeProject.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDiscardRenderedVideo = () => {
    if (confirm('Are you sure you want to delete this rendered video preview? You can adjust images or voiceover settings and re-render.')) {
      setRenderedVideoUrl(null);
      setVideoCurrentTime(0);
    }
  };

  const copyTimestamps = () => {
    if (!formattedTimestampsText) return;
    navigator.clipboard.writeText(formattedTimestampsText);
    setCopiedTimestamps(true);
    setTimeout(() => setCopiedTimestamps(false), 2500);
  };

  const downloadTimestampsTxt = () => {
    if (!formattedTimestampsText || !activeProject) return;
    const blob = new Blob([formattedTimestampsText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `whisper_timestamps_${activeProject.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const copySinglePrompt = (sceneId: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSceneId(sceneId);
    setTimeout(() => setCopiedSceneId(null), 2000);
  };

  const copyAllPrompts = () => {
    if (!activeProject) return;
    const text = activeProject.scenes.map((s) => s.image_prompt.positive_prompt).join('\n\n');
    navigator.clipboard.writeText(text);
    setCopiedAllPrompts(true);
    setTimeout(() => setCopiedAllPrompts(false), 2500);
  };

  const downloadPromptsTxt = () => {
    if (!activeProject) return;
    const content = activeProject.scenes.map((s) => s.image_prompt.positive_prompt).join('\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prompts_${activeProject.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /* ------------------------ Render ------------------------ */
  return (
    <>
      {/* Ambient background */}
      <div className="ambient-bg" />

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="sidebar-overlay lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="app-shell">
        {/* ═══════ Sidebar ═══════ */}
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          {/* Brand */}
          <div
            className="sidebar-section"
            style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
            onClick={() => { setActiveProject(null); setActiveTab('create'); setSidebarOpen(false); }}
          >
            <div style={{
              width: 34, height: 34, borderRadius: 10,
              background: 'linear-gradient(135deg, #7c5cfc, #f43f7a)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <Film style={{ width: 16, height: 16, color: 'white' }} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>AutoStudio AI</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1 }}>FFmpeg Video Engine</div>
            </div>
            {/* Mobile close */}
            <button
              className="lg:hidden"
              onClick={(e) => { e.stopPropagation(); setSidebarOpen(false); }}
              style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
            >
              <X style={{ width: 18, height: 18 }} />
            </button>
          </div>

          {/* Navigation */}
          <div className="sidebar-section">
            <div className="sidebar-title">Workspace</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <button
                onClick={() => { setActiveProject(null); setActiveTab('create'); setSidebarOpen(false); }}
                className={`chip ${!activeProject && activeTab === 'create' ? 'selected' : ''}`}
                style={{ borderRadius: 'var(--radius-sm)' }}
              >
                <Sparkles style={{ width: 15, height: 15, flexShrink: 0, color: 'var(--accent-violet)' }} />
                <span className="chip-label">Create Explainer Video</span>
              </button>
            </div>
          </div>

          {/* History */}
          <div className="sidebar-section" style={{ flex: 1, overflowY: 'auto' }}>
            <div className="sidebar-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>History</span>
              <span style={{ fontSize: 10, color: 'var(--accent-violet)', fontWeight: 600 }}>{projectHistory.length}</span>
            </div>

            {projectHistory.length === 0 ? (
              <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                No projects yet. Generate your first script to see it here.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {projectHistory.slice(0, 8).map((p) => (
                  <div
                    key={p.id}
                    onClick={() => { setActiveProject(p); setActiveTab('create'); setSidebarOpen(false); }}
                    className={`history-card ${activeProject?.id === p.id ? 'active' : ''}`}
                  >
                    <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.4, marginBottom: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="badge" style={{ background: 'var(--accent-violet-soft)', color: 'var(--accent-violet)' }}>{p.style}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{p.scenes.length} scenes</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar Footer */}
          <div className="sidebar-section" style={{ paddingTop: 12, paddingBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div className="status-dot" style={{ background: 'var(--accent-emerald)' }} />
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>FFmpeg 1080p Engine Active</span>
            </div>
          </div>
        </aside>

        {/* ═══════ Main ═══════ */}
        <div className="main-content">
          {/* Topbar */}
          <div className="topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                className="lg:hidden btn-ghost"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu style={{ width: 18, height: 18 }} />
              </button>

              {/* Step indicator */}
              <div className="step-nav" style={{ display: 'flex', alignItems: 'center' }}>
                <div
                  className={`step-item ${!activeProject ? 'active' : 'completed'}`}
                  onClick={() => { setActiveProject(null); setActiveTab('create'); }}
                  style={{ cursor: 'pointer' }}
                  title="Create new video"
                >
                  <span className="step-dot" />
                  <span>Configure</span>
                </div>
                <div className="step-connector" />
                <div
                  className={`step-item ${activeProject && activeTab === 'create' ? 'active' : activeProject ? 'completed' : ''}`}
                  onClick={() => setActiveTab('create')}
                  style={{ cursor: activeProject ? 'pointer' : 'default' }}
                >
                  <span className="step-dot" />
                  <span>Script & Prompts</span>
                </div>
                <div className="step-connector" />
                <div className={`step-item ${activeTab === 'voiceover' ? 'active' : voiceoverAudioUrl ? 'completed' : ''}`}>
                  <span className="step-dot" />
                  <span>TTS & Timestamps</span>
                </div>
                <div className="step-connector" />
                <div className={`step-item ${activeTab === 'render' ? 'active' : renderedVideoUrl ? 'completed' : ''}`}>
                  <span className="step-dot" />
                  <span>Render Video</span>
                </div>
              </div>
            </div>

            {activeProject && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="file"
                  ref={batchFileInputRef}
                  multiple
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => handleBatchUploadAndAIMatch(e.target.files)}
                />
                <button
                  className="btn-secondary"
                  onClick={() => batchFileInputRef.current?.click()}
                  disabled={isMatchingImages}
                  style={{ background: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)', borderColor: 'rgba(16,185,129,0.2)' }}
                >
                  {isMatchingImages ? (
                    <><RefreshCw className="spinner" style={{ width: 13, height: 13 }} /><span>Matching Images...</span></>
                  ) : (
                    <><Hash style={{ width: 13, height: 13 }} /><span>Batch Image Matcher (Numbered)</span></>
                  )}
                </button>
                <button className="btn-secondary" onClick={downloadPromptsTxt}>
                  <Download style={{ width: 13, height: 13 }} />
                  <span>Export .txt</span>
                </button>
                <button className="btn-secondary" onClick={copyAllPrompts}>
                  {copiedAllPrompts ? (
                    <><Check style={{ width: 13, height: 13, color: 'var(--accent-emerald)' }} /><span style={{ color: 'var(--accent-emerald)' }}>Copied!</span></>
                  ) : (
                    <><Copy style={{ width: 13, height: 13 }} /><span>Copy All Prompts</span></>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Workspace */}
          <div className="workspace">
            {/* Replicated Modal Overlay when generating */}
            {isGenerating && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  background: 'rgba(0, 0, 0, 0.75)',
                  backdropFilter: 'blur(8px)',
                  zIndex: 100,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 20
                }}
              >
                <div className="replicate-card replicate-card-blue animate-in" style={{ width: '100%', maxWidth: 460 }}>
                  <div className="replicate-card-content">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                      <div className="circle-ring-icon circle-ring-blue">
                        <RefreshCw className="spinner" style={{ width: 18, height: 18, color: '#60a5fa' }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <h3 style={{ fontSize: 16, fontWeight: 700, color: '#ffffff', margin: 0, marginBottom: 6 }}>
                          Just a minute...
                        </h3>
                        <p style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.5, margin: 0, marginBottom: 18 }}>
                          {generationStep || 'Your video script & prompts are generating right now. Just give us a second to finish.'}
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar & Cancel */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 4 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#60a5fa' }}>68%</span>
                        </div>
                        <div className="replicate-progress-track">
                          <div className="replicate-progress-fill" style={{ width: '68%' }} />
                        </div>
                      </div>
                      <button
                        type="button"
                        className="replicate-btn"
                        onClick={() => setIsGenerating(false)}
                        style={{ padding: '8px 16px', fontSize: 12 }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'create' && (
              <>
                {/* --- CREATE TAB --- */}
                {!activeProject ? (
                  <div className="animate-in" style={{ maxWidth: 640, margin: '0 auto' }}>
                    {/* --- Generation Form --- */}
                    <div style={{ textAlign: 'center', marginBottom: 36 }}>
                      <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>Create Explainer Video</h2>
                      <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                        Describe your topic and let Gemini generate a complete script with 2D doodle image prompts.
                      </p>
                    </div>

                    <form onSubmit={handleGenerate}>
                      <div className="replicate-card replicate-card-blue" style={{ marginBottom: 16 }}>
                        <div className="replicate-card-content" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                          {/* Topic */}
                          <div>
                            <label className="form-label">Topic or concept</label>
                            <textarea
                              rows={3}
                              value={topic}
                              onChange={(e) => setTopic(e.target.value)}
                              placeholder="e.g. Why you should never drive off immediately after starting your car..."
                              className="form-textarea"
                              required
                            />
                          </div>

                          {/* Aspect Ratio */}
                          <div>
                            <label className="form-label">Aspect Ratio</label>
                            <div className="chip-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                              <button
                                type="button"
                                onClick={() => setAspectRatio('16:9')}
                                className={`chip ${aspectRatio === '16:9' ? 'selected' : ''}`}
                              >
                                <div className="chip-icon" style={{ background: 'var(--accent-violet-soft)' }}>
                                  <Monitor style={{ width: 16, height: 16, color: 'var(--accent-violet)' }} />
                                </div>
                                <div>
                                  <div className="chip-label">16:9</div>
                                  <div className="chip-desc">YouTube Landscape</div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setAspectRatio('9:16')}
                                className={`chip ${aspectRatio === '9:16' ? 'selected' : ''}`}
                              >
                                <div className="chip-icon" style={{ background: 'var(--accent-rose-soft)' }}>
                                  <Smartphone style={{ width: 16, height: 16, color: 'var(--accent-rose)' }} />
                                </div>
                                <div>
                                  <div className="chip-label">9:16</div>
                                  <div className="chip-desc">Shorts / Reels</div>
                                </div>
                              </button>
                            </div>
                          </div>

                          {/* Style */}
                          <div>
                            <label className="form-label">Visual Style</label>
                            <div className="chip-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                              {STYLE_PRESETS.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => setSelectedStyle(p.id)}
                                  className={`chip ${selectedStyle === p.id ? 'selected' : ''}`}
                                >
                                  <span style={{ fontSize: 18 }}>{p.icon}</span>
                                  <span className="chip-label">{p.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Duration */}
                          <div>
                            <label className="form-label">Duration</label>
                            <div className="chip-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                              {DURATIONS.map((d) => (
                                <button
                                  key={d.value}
                                  type="button"
                                  onClick={() => setTargetDuration(d.value)}
                                  className={`chip ${targetDuration === d.value ? 'selected' : ''}`}
                                  style={{ justifyContent: 'center', textAlign: 'center', flexDirection: 'column', gap: 2 }}
                                >
                                  <span className="chip-label">{d.label}</span>
                                  <span className="chip-desc">{d.desc}</span>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Visual Pacing & Density */}
                          <div>
                            <label className="form-label">Visual Pacing & Density</label>

                            <div className="chip-grid" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: sceneMode === 'custom' ? 12 : 0 }}>
                              <button
                                type="button"
                                onClick={() => setSceneMode('default')}
                                className={`chip ${sceneMode === 'default' ? 'selected' : ''}`}
                              >
                                <span style={{ fontSize: 16 }}>✨</span>
                                <div>
                                  <div className="chip-label">Default Option</div>
                                  <div className="chip-desc">AI auto-balances pacing</div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSceneMode('custom')}
                                className={`chip ${sceneMode === 'custom' ? 'selected' : ''}`}
                              >
                                <span style={{ fontSize: 16 }}>🎚️</span>
                                <div>
                                  <div className="chip-label">Custom Pacing</div>
                                  <div className="chip-desc">Adjust pacing intensity</div>
                                </div>
                              </button>
                            </div>

                            {sceneMode === 'custom' && (() => {
                              const STOP_POSITIONS = [0, 33.33, 66.66, 100];
                              const densityIndex: Record<string, number> = { low: 0, medium: 1, high: 2, max: 3 };
                              const currentIdx = densityIndex[sceneDensity];
                              const fillPercent = STOP_POSITIONS[currentIdx];
                              const accentColor = DENSITY_PRESETS[currentIdx].color;

                              return (
                                <div
                                  style={{
                                    background: 'rgba(12, 14, 24, 0.85)',
                                    border: '1px solid rgba(255, 255, 255, 0.06)',
                                    borderRadius: 14,
                                    padding: '18px 24px 16px',
                                    marginTop: 12,
                                  }}
                                >
                                  {/* Seekbar Track Container */}
                                  <div
                                    style={{
                                      position: 'relative',
                                      height: 48,
                                      marginBottom: 4,
                                    }}
                                  >
                                    {/* Background Track */}
                                    <div
                                      style={{
                                        position: 'absolute',
                                        top: 20,
                                        left: 0,
                                        right: 0,
                                        height: 6,
                                        borderRadius: 3,
                                        background: 'rgba(255, 255, 255, 0.08)',
                                      }}
                                    />

                                    {/* Filled Track (progress) */}
                                    <div
                                      style={{
                                        position: 'absolute',
                                        top: 20,
                                        left: 0,
                                        width: `${fillPercent}%`,
                                        height: 6,
                                        borderRadius: 3,
                                        background: `linear-gradient(90deg, #7c5cfc, ${accentColor})`,
                                        transition: 'width 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
                                        boxShadow: `0 0 12px ${accentColor}40`,
                                      }}
                                    />

                                    {/* Stop Marks + Knob */}
                                    {DENSITY_PRESETS.map((opt, idx) => {
                                      const isSelected = idx === currentIdx;
                                      const isFilled = idx <= currentIdx;
                                      const leftPos = STOP_POSITIONS[idx];

                                      return (
                                        <div
                                          key={opt.id}
                                          onClick={() => setSceneDensity(opt.id)}
                                          style={{
                                            position: 'absolute',
                                            left: `${leftPos}%`,
                                            top: 0,
                                            transform: 'translateX(-50%)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            cursor: 'pointer',
                                            zIndex: isSelected ? 4 : 2,
                                            width: 32,
                                          }}
                                        >
                                          {/* Tick mark on the track */}
                                          <div
                                            style={{
                                              width: 2,
                                              height: isSelected ? 10 : 16,
                                              marginTop: isSelected ? 0 : 8,
                                              background: isFilled ? accentColor : 'rgba(255, 255, 255, 0.2)',
                                              borderRadius: 1,
                                              transition: 'all 0.25s ease',
                                            }}
                                          />

                                          {/* Knob (only on selected) */}
                                          {isSelected && (
                                            <div
                                              style={{
                                                width: 18,
                                                height: 18,
                                                borderRadius: '50%',
                                                background: '#fff',
                                                border: `3px solid ${accentColor}`,
                                                boxShadow: `0 0 0 4px ${accentColor}25, 0 2px 8px rgba(0,0,0,0.4)`,
                                                marginTop: -4,
                                                transition: 'all 0.25s ease',
                                              }}
                                            />
                                          )}

                                          {/* Spacer for non-selected to keep labels aligned */}
                                          {!isSelected && (
                                            <div style={{ height: 14 }} />
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>

                                  {/* Labels Row */}
                                  <div
                                    style={{
                                      position: 'relative',
                                      height: 20,
                                    }}
                                  >
                                    {DENSITY_PRESETS.map((opt, idx) => {
                                      const isSelected = idx === currentIdx;
                                      const leftPos = STOP_POSITIONS[idx];

                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          onClick={() => setSceneDensity(opt.id)}
                                          style={{
                                            position: 'absolute',
                                            left: `${leftPos}%`,
                                            transform: 'translateX(-50%)',
                                            background: 'none',
                                            border: 'none',
                                            padding: 0,
                                            cursor: 'pointer',
                                            fontSize: 11,
                                            fontWeight: isSelected ? 700 : 400,
                                            color: isSelected ? accentColor : 'rgba(255, 255, 255, 0.35)',
                                            letterSpacing: '0.02em',
                                            transition: 'all 0.25s ease',
                                            whiteSpace: 'nowrap',
                                          }}
                                        >
                                          {opt.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>

                      {/* Generate Button */}
                      <button
                        type="submit"
                        disabled={isGenerating || !topic.trim()}
                        className="btn-primary"
                      >
                        {isGenerating ? (
                          <>
                            <div className="spinner" />
                            <span>{generationStep || 'Generating...'}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles style={{ width: 16, height: 16 }} />
                            <span>Generate Script & Prompts</span>
                            <ArrowRight style={{ width: 14, height: 14, marginLeft: 4 }} />
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                ) : (
                  /* --- Results View --- */
                  <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Project Header */}
                    <div className="replicate-card replicate-card-green">
                      <div className="replicate-card-content">
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flex: 1, minWidth: 200 }}>
                            <div className="circle-ring-icon circle-ring-green" style={{ marginTop: 2 }}>
                              <Check style={{ width: 18, height: 18 }} />
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                                <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                                  {activeProject.style}
                                </span>
                                <span className="badge" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.3)' }}>
                                  {activeProject.scenes.length} Scenes
                                </span>
                              </div>
                              <h2 style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.35, marginBottom: 4, color: '#ffffff' }}>
                                {activeProject.title}
                              </h2>
                              <p style={{ fontSize: 12, color: '#94a3b8' }}>
                                Topic: {activeProject.topic}
                              </p>
                            </div>
                          </div>

                          <button
                            className="replicate-btn"
                            onClick={() => setActiveProject(null)}
                          >
                            ← New Script
                          </button>
                        </div>

                        {/* Narration */}
                        <div style={{ marginTop: 20 }}>
                          <div className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Mic style={{ width: 12, height: 12, color: 'var(--accent-rose)' }} />
                            Full Narration
                          </div>
                          <div className="narration-block">
                            <span style={{ paddingLeft: 16 }}>{activeProject.full_narration}</span>
                          </div>
                        </div>

                        {/* Quick actions */}
                        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button className="btn-rose" style={{ width: 'auto', padding: '10px 16px', fontSize: 12 }} onClick={() => setActiveTab('voiceover')}>
                            <Volume2 style={{ width: 14, height: 14 }} />
                            Generate Voiceover & Timestamps
                            <ArrowRight style={{ width: 12, height: 12 }} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Section Title */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Layers style={{ width: 16, height: 16, color: 'var(--accent-violet)' }} />
                        <h3 style={{ fontSize: 14, fontWeight: 600 }}>Scene Breakdown & Image Prompts</h3>
                      </div>

                      <button
                        onClick={() => handleTriggerZapiFlowAutomation()}
                        disabled={isAutomatingZapiFlow}
                        className="btn-ghost"
                        style={{
                          background: 'rgba(124, 92, 252, 0.12)',
                          border: '1px solid rgba(124, 92, 252, 0.3)',
                          color: '#a78bfa',
                          fontSize: 12,
                          padding: '6px 14px',
                          borderRadius: 8,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Sparkles style={{ width: 14, height: 14 }} />
                        {isAutomatingZapiFlow ? 'Injecting Prompts...' : 'Auto-Sync Google Flow (ZAPI FLOW CDP)'}
                      </button>
                    </div>

                    {zapiFlowLogMessage && (
                      <div style={{
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: 'rgba(124, 92, 252, 0.1)',
                        border: '1px solid rgba(124, 92, 252, 0.25)',
                        fontSize: 12,
                        color: '#a78bfa',
                        fontWeight: 600,
                        marginTop: -8,
                      }}>
                        {zapiFlowLogMessage}
                      </div>
                    )}

                    {/* Scene Cards */}
                    {activeProject.scenes.map((scene: Scene, idx: number) => (
                      <div key={scene.scene_number} className="scene-card animate-in" style={{ animationDelay: `${idx * 50}ms` }}>
                        <div className="scene-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span className="scene-badge" style={{ background: 'var(--accent-violet-soft)', color: 'var(--accent-violet)' }}>
                              <Hash style={{ width: 11, height: 11 }} />
                              {scene.scene_number}
                            </span>
                            {scene.hook && (
                              <span style={{ fontSize: 11, color: 'var(--accent-rose)', fontWeight: 600 }}>
                                {scene.hook}
                              </span>
                            )}
                          </div>
                          <span className="badge" style={{ background: 'rgba(255,255,255,0.04)', color: 'var(--text-muted)' }}>
                            <Clock style={{ width: 10, height: 10 }} />
                            ~{scene.duration_estimated}s
                          </span>
                        </div>

                        <div className="scene-body">
                          <div className="scene-columns">
                            <div className="scene-col">
                              <div className="scene-col-label">
                                <Mic style={{ width: 10, height: 10, color: 'var(--accent-violet)' }} />
                                Narration
                              </div>
                              <div className="scene-col-text">{scene.narration_text}</div>
                            </div>
                            <div className="scene-col">
                              <div className="scene-col-label">
                                <Film style={{ width: 10, height: 10, color: 'var(--accent-rose)' }} />
                                Visual Action
                              </div>
                              <div className="scene-col-text">{scene.visual_description}</div>
                            </div>
                          </div>

                          {/* Prompt & Custom Image Slot */}
                          <div className="prompt-box">
                            <div className="prompt-box-header">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <ImageIcon style={{ width: 13, height: 13, color: 'var(--accent-violet)' }} />
                                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>Image Slot & Prompt</span>
                                <span className="badge" style={{ background: 'rgba(124,92,252,0.08)', color: 'rgba(124,92,252,0.7)', marginLeft: 4 }}>
                                  {scene.image_prompt.aspect_ratio}
                                </span>
                              </div>
                              <button
                                className="btn-ghost"
                                onClick={() => copySinglePrompt(scene.scene_number, scene.image_prompt.positive_prompt)}
                              >
                                {copiedSceneId === scene.scene_number ? (
                                  <><Check style={{ width: 12, height: 12, color: 'var(--accent-emerald)' }} /><span style={{ color: 'var(--accent-emerald)' }}>Copied</span></>
                                ) : (
                                  <><Copy style={{ width: 12, height: 12 }} /><span>Copy Prompt</span></>
                                )}
                              </button>
                            </div>
                            <div className="prompt-text" style={{ marginBottom: 12 }}>{scene.image_prompt.positive_prompt}</div>

                            {/* Scene Custom Image Slot */}
                            <div style={{
                              padding: 12,
                              borderRadius: 'var(--radius-lg)',
                              background: 'rgba(0,0,0,0.3)',
                              border: '1px dashed rgba(255,255,255,0.1)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 12
                            }}>
                              {(scene as any).custom_image ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
                                  <img
                                    src={(scene as any).custom_image}
                                    alt={`Scene #${scene.scene_number}`}
                                    style={{ width: 80, height: 45, objectFit: 'cover', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255,255,255,0.1)' }}
                                  />
                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent-emerald)' }}>Custom Image Attached</div>
                                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Ready for video rendering</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSingleImage(idx)}
                                    className="btn-ghost"
                                    style={{ color: 'var(--accent-rose)', fontSize: 11 }}
                                  >
                                    Remove
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 12 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <ImageIcon style={{ width: 16, height: 16, color: 'var(--text-muted)' }} />
                                    <div>
                                      <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)' }}>Upload Image for Scene #{scene.scene_number}</div>
                                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>PNG or JPEG format</div>
                                    </div>
                                  </div>
                                  <label style={{
                                    padding: '6px 12px',
                                    borderRadius: 'var(--radius-md)',
                                    background: 'rgba(255,255,255,0.06)',
                                    border: '1px solid rgba(255,255,255,0.1)',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    color: 'var(--text-primary)',
                                    cursor: 'pointer'
                                  }}>
                                    Choose File
                                    <input
                                      type="file"
                                      accept="image/*"
                                      style={{ display: 'none' }}
                                      onChange={(e) => handleSingleImageUpload(idx, e.target.files?.[0])}
                                    />
                                  </label>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === 'voiceover' && (
              /* --- VOICEOVER & TIMESTAMPS TAB --- */
              <div className="animate-in" style={{ maxWidth: 680, margin: '0 auto' }}>
                {/* Page Header */}
                <div style={{ textAlign: 'center', marginBottom: 40 }}>
                  <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '6px 14px', borderRadius: 'var(--radius-full)',
                    background: 'var(--accent-rose-soft)', border: '1px solid rgba(244,63,122,0.15)',
                    marginBottom: 16, fontSize: 11, fontWeight: 600, color: 'var(--accent-rose)',
                  }}>
                    <Volume2 style={{ width: 12, height: 12 }} />
                    Powered by Gemini 3.1 Flash TTS & Groq Whisper v3 Turbo
                  </div>
                  <h2 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8, letterSpacing: '-0.02em' }}>
                    Voice & Timestamp Studio
                  </h2>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: 440, margin: '0 auto' }}>
                    Synthesize voiceover audio, then extract millisecond-precision word timestamps for video editing.
                  </p>
                </div>

                {!activeProject?.full_narration ? (
                  <div className="empty-state card">
                    <div className="empty-icon-wrapper" style={{ background: 'var(--accent-rose-soft)', borderColor: 'rgba(244,63,122,0.15)' }}>
                      <Mic style={{ width: 28, height: 28, color: 'var(--accent-rose)' }} />
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>No Script Available</h3>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 300 }}>
                      Generate a script first, then come back here to create the voiceover.
                    </p>
                    <button
                      className="btn-secondary"
                      style={{ marginTop: 20 }}
                      onClick={() => setActiveTab('create')}
                    >
                      <ArrowRight style={{ width: 13, height: 13, transform: 'rotate(180deg)' }} />
                      Go to Script Generator
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                    {/* --- Section 1: Script Preview --- */}
                    <div className="card">
                      <div className="card-inner">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                          <div className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <FileText style={{ width: 12, height: 12, color: 'var(--accent-violet)' }} />
                            Script Preview
                          </div>
                          <span className="badge" style={{ background: 'var(--accent-violet-soft)', color: 'var(--accent-violet)' }}>
                            {activeProject.full_narration.split(' ').length} words
                          </span>
                        </div>
                        <div className="narration-block">
                          <span style={{ paddingLeft: 16 }}>{activeProject.full_narration}</span>
                        </div>
                      </div>
                    </div>

                    {/* --- Section 2: TTS Voice Selection --- */}
                    <div className="card">
                      <div className="card-inner">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                          <div className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Volume2 style={{ width: 12, height: 12, color: 'var(--accent-rose)' }} />
                            TTS Voice Persona
                          </div>
                          <span className="badge" style={{ background: 'var(--accent-rose-soft)', color: 'var(--accent-rose)' }}>
                            Gemini 3.1 Flash
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {TTS_VOICES.map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setSelectedVoice(v.id)}
                              className={`chip ${selectedVoice === v.id ? 'selected' : ''}`}
                            >
                              <div style={{
                                width: 32, height: 32, borderRadius: 'var(--radius-sm)',
                                background: `${v.color}18`, border: `1px solid ${v.color}30`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                              }}>
                                <Mic style={{ width: 14, height: 14, color: v.color }} />
                              </div>
                              <div style={{ flex: 1 }}>
                                <div className="chip-label">{v.label}</div>
                                <div className="chip-desc">{v.desc}</div>
                              </div>
                              {selectedVoice === v.id && (
                                <div style={{
                                  width: 22, height: 22, borderRadius: '50%',
                                  background: 'var(--accent-violet-soft)', border: '1px solid rgba(124,92,252,0.3)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                }}>
                                  <Check style={{ width: 12, height: 12, color: 'var(--accent-violet)' }} />
                                </div>
                              )}
                            </button>
                          ))}
                        </div>

                        {/* Generate Voiceover Button */}
                        <button
                          type="button"
                          onClick={handleGenerateVoiceover}
                          disabled={isGeneratingVoice}
                          className="btn-rose"
                          style={{ marginTop: 16 }}
                        >
                          {isGeneratingVoice ? (
                            <><div className="spinner" /><span>Synthesizing {selectedVoice} voiceover...</span></>
                          ) : (
                            <><Mic style={{ width: 16, height: 16 }} /><span>Generate {selectedVoice} Voiceover</span><ArrowRight style={{ width: 14, height: 14 }} /></>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* --- Section 3: Audio Playback --- */}
                    {voiceoverAudioUrl && (
                      <div className="card animate-in">
                        <div className="card-inner">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                            <div className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 5 }}>
                              <Music style={{ width: 12, height: 12, color: 'var(--accent-emerald)' }} />
                              Generated Audio
                            </div>
                            <span className="badge" style={{ background: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }}>
                              <span className="status-dot" style={{ background: 'var(--accent-emerald)', width: 5, height: 5 }} />
                              Ready
                            </span>
                          </div>

                          <audio ref={audioRef} src={voiceoverAudioUrl} onEnded={() => setIsPlayingAudio(false)} style={{ display: 'none' }} />

                          {/* Player UI */}
                          <div style={{
                            background: 'var(--bg-primary)', border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-md)', padding: 16,
                            display: 'flex', alignItems: 'center', gap: 16,
                          }}>
                            <button type="button" onClick={togglePlayAudio} className="play-btn">
                              {isPlayingAudio ? (
                                <Pause style={{ width: 16, height: 16 }} />
                              ) : (
                                <Play style={{ width: 16, height: 16, marginLeft: 2 }} />
                              )}
                            </button>

                            {/* Waveform visual */}
                            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 2, height: 32 }}>
                              {Array.from({ length: 40 }).map((_, i) => {
                                const h = Math.max(4, Math.sin(i * 0.45 + 1) * 14 + Math.cos(i * 0.7) * 8 + 16);
                                return (
                                  <div key={i} style={{
                                    width: 3, height: h, borderRadius: 2, flexShrink: 0,
                                    background: isPlayingAudio
                                      ? `rgba(244, 63, 122, ${0.3 + Math.sin(i * 0.3) * 0.4})`
                                      : 'rgba(255,255,255,0.08)',
                                    transition: 'background 0.3s ease',
                                  }} />
                                );
                              })}
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                                {selectedVoice}
                              </div>
                              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                                WAV · 24kHz
                              </div>
                            </div>
                          </div>

                          {/* Audio action buttons */}
                          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                            <button className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={downloadVoiceoverWav}>
                              <Download style={{ width: 13, height: 13 }} />
                              Download .wav
                            </button>
                            <button className="btn-rose" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }} onClick={() => setActiveTab('render')}>
                              <Clapperboard style={{ width: 13, height: 13 }} />
                              Proceed to Render Video →
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* --- Section 4: Groq Whisper STT --- */}
                    {voiceoverAudioUrl && (
                      <div className="card animate-in" style={{ borderColor: 'rgba(16, 185, 129, 0.12)' }}>
                        <div className="card-inner">
                          {/* Section header */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                            <div className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 5 }}>
                              <Timer style={{ width: 12, height: 12, color: 'var(--accent-emerald)' }} />
                              Word-Level Timestamps
                            </div>
                            <span className="badge" style={{ background: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)', fontFamily: "'JetBrains Mono', monospace" }}>
                              whisper-large-v3-turbo
                            </span>
                          </div>
                          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
                            Send voiceover audio to Groq Whisper v3 Turbo for millisecond-precision word timestamp extraction.
                          </p>

                          {/* Generate timestamps button */}
                          <button
                            type="button"
                            onClick={handleGenerateTimestamps}
                            disabled={isGeneratingTimestamps}
                            className="btn-primary"
                            style={{
                              background: isGeneratingTimestamps
                                ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                                : 'linear-gradient(135deg, #10b981 0%, #0d9488 50%, #059669 100%)',
                            }}
                          >
                            {isGeneratingTimestamps ? (
                              <><div className="spinner" /><span>Calculating word timestamps...</span></>
                            ) : (
                              <><Timer style={{ width: 16, height: 16 }} /><span>Calculate Timestamps</span><ArrowRight style={{ width: 14, height: 14 }} /></>
                            )}
                          </button>

                          {/* Timestamps result */}
                          {formattedTimestampsText && (
                            <div className="animate-in" style={{ marginTop: 16 }}>
                              {/* Result header with actions */}
                              <div style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid var(--border-subtle)',
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <div className="status-dot" style={{ background: 'var(--accent-emerald)' }} />
                                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {formattedTimestampsText.split('\n').length} Words Timestamped
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <button className="btn-ghost" onClick={copyTimestamps}>
                                    {copiedTimestamps ? (
                                      <><Check style={{ width: 12, height: 12, color: 'var(--accent-emerald)' }} /><span style={{ color: 'var(--accent-emerald)' }}>Copied!</span></>
                                    ) : (
                                      <><Copy style={{ width: 12, height: 12 }} /><span>Copy All</span></>
                                    )}
                                  </button>
                                  <button className="btn-secondary" style={{ padding: '5px 10px', fontSize: 11 }} onClick={downloadTimestampsTxt}>
                                    <Download style={{ width: 12, height: 12 }} />
                                    <span>.txt</span>
                                  </button>
                                </div>
                              </div>

                              {/* Timestamp lines */}
                              <div style={{
                                background: 'var(--bg-primary)',
                                border: '1px solid rgba(16, 185, 129, 0.1)',
                                borderRadius: 'var(--radius-md)',
                                maxHeight: 320, overflowY: 'auto',
                              }}>
                                {formattedTimestampsText.split('\n').map((line, i) => {
                                  const timeMatch = line.match(/^\[(.+?)\]\s*-\s*\[(.+?)\]\s*(.+)$/);
                                  return (
                                    <div key={i} style={{
                                      display: 'flex', alignItems: 'center', gap: 10,
                                      padding: '8px 14px',
                                      borderBottom: i < formattedTimestampsText.split('\n').length - 1
                                        ? '1px solid rgba(255,255,255,0.03)' : 'none',
                                      fontSize: 12,
                                      transition: 'background 0.15s ease',
                                    }}
                                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(16,185,129,0.04)')}
                                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                                    >
                                      <span style={{
                                        fontFamily: "'JetBrains Mono', monospace", fontSize: 10,
                                        color: 'rgba(16, 185, 129, 0.7)', flexShrink: 0, minWidth: 130,
                                      }}>
                                        {timeMatch ? `${timeMatch[1]} → ${timeMatch[2]}` : ''}
                                      </span>
                                      <span style={{
                                        color: 'var(--text-primary)', fontWeight: 500,
                                      }}>
                                        {timeMatch ? timeMatch[3] : line}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'render' && (
              /* --- VIDEO RENDER STUDIO TAB --- */
              <div className="animate-in" style={{ maxWidth: 720, margin: '0 auto' }}>
                {/* Page Header */}
                <div style={{ textAlign: 'center', marginBottom: 36 }}>
                  <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '6px 14px', borderRadius: 'var(--radius-full)',
                    background: 'var(--accent-violet-soft)', border: '1px solid rgba(124,92,252,0.2)',
                    marginBottom: 16, fontSize: 11, fontWeight: 600, color: 'var(--accent-violet)',
                  }}>
                    <Clapperboard style={{ width: 12, height: 12 }} />
                    FFmpeg 1080p Video Rendering Pipeline
                  </div>
                  <h2 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8, letterSpacing: '-0.02em' }}>
                    Render Explainer Video (.mp4)
                  </h2>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: 460, margin: '0 auto' }}>
                    Combine 2D doodle images, TTS audio, and synchronized subtitle captions into a finished MP4 video.
                  </p>
                </div>

                {!activeProject ? (
                  <div className="empty-state card">
                    <div className="empty-icon-wrapper">
                      <Film style={{ width: 28, height: 28, color: 'var(--accent-violet)' }} />
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>No Script Available</h3>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 300 }}>
                      Generate a script first, then come back to render your video.
                    </p>
                    <button
                      className="btn-secondary"
                      style={{ marginTop: 20 }}
                      onClick={() => setActiveTab('create')}
                    >
                      <ArrowRight style={{ width: 13, height: 13, transform: 'rotate(180deg)' }} />
                      Go to Script Generator
                    </button>
                  </div>
                ) : !voiceoverAudioUrl ? (
                  <div className="empty-state card">
                    <div className="empty-icon-wrapper" style={{ background: 'var(--accent-rose-soft)', borderColor: 'rgba(244,63,122,0.15)' }}>
                      <Mic style={{ width: 28, height: 28, color: 'var(--accent-rose)' }} />
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Voiceover Required</h3>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 320 }}>
                      Synthesize TTS voiceover audio before compiling the video.
                    </p>
                    <button
                      className="btn-rose"
                      style={{ marginTop: 20, width: 'auto', padding: '10px 20px' }}
                      onClick={() => setActiveTab('voiceover')}
                    >
                      <Volume2 style={{ width: 14, height: 14 }} />
                      Generate Voiceover First →
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Render Readiness Summary Card */}
                    <div className="card">
                      <div className="card-inner">
                        <div className="form-label" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <CheckCircle2 style={{ width: 13, height: 13, color: 'var(--accent-emerald)' }} />
                          Render Assets Ready
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                          <div style={{ background: 'var(--bg-primary)', padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Scenes</div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>{activeProject.scenes.length} Scenes</div>
                          </div>

                          <div style={{ background: 'var(--bg-primary)', padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Aspect Ratio</div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>{aspectRatio}</div>
                          </div>

                          <div style={{ background: 'var(--bg-primary)', padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Image Source</div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: activeProject.scenes.some((s: any) => s.custom_image || s.image_data_url) ? 'var(--accent-emerald)' : 'var(--accent-violet)', marginTop: 2 }}>
                              {activeProject.scenes.filter((s: any) => s.custom_image || s.image_data_url).length > 0
                                ? `${activeProject.scenes.filter((s: any) => s.custom_image || s.image_data_url).length}/${activeProject.scenes.length} Custom Images`
                                : 'Auto Doodle Engine'}
                            </div>
                          </div>

                          <div style={{ background: 'var(--bg-primary)', padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>TTS Voice</div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>{selectedVoice}</div>
                          </div>

                          <div style={{ background: 'var(--bg-primary)', padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Subtitles</div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: wordTimestampsList.length > 0 ? 'var(--accent-emerald)' : 'var(--text-secondary)', marginTop: 2 }}>
                              {wordTimestampsList.length > 0 ? 'Whisper ASS' : 'Standard'}
                            </div>
                          </div>
                        </div>

                        {/* Scene Image Filmstrip Preview Carousel */}
                        <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                              <ImageIcon style={{ width: 13, height: 13, color: 'var(--accent-emerald)' }} />
                              <span>Scene Images Filmstrip Preview</span>
                            </div>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => batchFileInputRef.current?.click()}
                              style={{ fontSize: 11, color: 'var(--accent-emerald)' }}
                            >
                              + Upload / Match Images (Numbered)
                            </button>
                          </div>

                          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6 }}>
                            {activeProject.scenes.map((scene: any) => (
                              <div key={scene.scene_number} style={{
                                flexShrink: 0, width: 100, height: 56, borderRadius: 'var(--radius-sm)',
                                background: 'var(--bg-primary)', border: '1px solid var(--border-subtle)',
                                overflow: 'hidden', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center'
                              }}>
                                {scene.custom_image || scene.image_data_url ? (
                                  <img src={scene.custom_image || scene.image_data_url} alt={`Scene #${scene.scene_number}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <div style={{ textAlign: 'center', padding: 4 }}>
                                    <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--accent-violet)' }}>SCENE #{scene.scene_number}</div>
                                    <div style={{ fontSize: 8, color: 'var(--text-muted)' }}>Auto Doodle</div>
                                  </div>
                                )}
                                <span style={{
                                  position: 'absolute', bottom: 2, right: 2, background: 'rgba(0,0,0,0.7)',
                                  fontSize: 8, fontWeight: 700, padding: '1px 4px', borderRadius: 3, color: '#fff'
                                }}>
                                  #{scene.scene_number}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Render Action Button */}
                        <button
                          type="button"
                          onClick={handleRenderVideo}
                          disabled={isRenderingVideo}
                          className="btn-primary"
                          style={{ marginTop: 20, padding: 16, fontSize: 14 }}
                        >
                          {isRenderingVideo ? (
                            <>
                              <div className="spinner" />
                              <span>{renderStatusMessage || 'Rendering video with FFmpeg...'}</span>
                            </>
                          ) : (
                            <>
                              <Clapperboard style={{ width: 18, height: 18 }} />
                              <span>Render 1080p Video (.mp4)</span>
                              <ArrowRight style={{ width: 16, height: 16 }} />
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Rendered MP4 Video Preview & Download */}
                    {renderedVideoUrl && (
                      <div className="card animate-in" style={{ borderColor: 'rgba(124,92,252,0.3)' }}>
                        <div className="card-inner">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Film style={{ width: 14, height: 14, color: 'var(--accent-violet)' }} />
                              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                                Rendered Video Preview (.mp4)
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span className="badge" style={{ background: 'var(--accent-emerald-soft)', color: 'var(--accent-emerald)' }}>
                                1080p H.264
                              </span>
                              <button
                                type="button"
                                onClick={handleDiscardRenderedVideo}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.1)',
                                  border: '1px solid rgba(239, 68, 68, 0.25)',
                                  color: '#f87171',
                                  borderRadius: 'var(--radius-sm)',
                                  padding: '4px 10px',
                                  fontSize: 11,
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}
                                title="Delete video preview"
                              >
                                <Trash2 style={{ width: 12, height: 12 }} />
                                Delete Video
                              </button>
                            </div>
                          </div>

                          {/* HTML5 Video Player */}
                          <div style={{
                            background: '#000000', borderRadius: 'var(--radius-md)',
                            overflow: 'hidden', border: '1px solid var(--border-subtle)',
                            maxHeight: 480, display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>
                            <video
                              ref={videoRef}
                              src={renderedVideoUrl}
                              controls
                              onTimeUpdate={(e) => setVideoCurrentTime(e.currentTarget.currentTime)}
                              className="w-full h-auto max-h-[440px]"
                            />
                          </div>

                          {/* Live Audio & Scene Sync Teleprompter Box */}
                          <div style={{
                            marginTop: 16,
                            padding: 16,
                            borderRadius: 'var(--radius-lg)',
                            background: 'rgba(0,0,0,0.5)',
                            border: '1px solid rgba(16,185,129,0.2)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 12
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <Volume2 style={{ width: 14, height: 14, color: 'var(--accent-emerald)' }} />
                                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-emerald)' }}>Live Speech & Scene Sync Teleprompter</span>
                              </div>
                              <span className="badge" style={{ background: 'rgba(16,185,129,0.1)', color: 'var(--accent-emerald)', fontFamily: 'monospace' }}>
                                Time: {videoCurrentTime.toFixed(2)}s
                              </span>
                            </div>

                            {/* Active Scene Indicator Card */}
                            {(() => {
                              let accumStart = 0;
                              let activeScene = activeProject.scenes[0];

                              for (let i = 0; i < activeProject.scenes.length; i++) {
                                const scene = activeProject.scenes[i];
                                const duration = (scene as any).duration_seconds || (scene as any).duration_estimated || 2.5;
                                const start = (scene as any).start_time !== undefined ? (scene as any).start_time : accumStart;
                                const end = start + duration;
                                accumStart = end;

                                if (videoCurrentTime >= start && videoCurrentTime < end) {
                                  activeScene = scene;
                                  break;
                                }
                              }

                              return (
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 12,
                                  padding: 12,
                                  borderRadius: 'var(--radius-md)',
                                  background: 'rgba(16,185,129,0.06)',
                                  border: '1px solid rgba(16,185,129,0.15)'
                                }}>
                                  {activeScene && ((activeScene as any).custom_image || (activeScene as any).image_data_url) && (
                                    <img
                                      src={(activeScene as any).custom_image || (activeScene as any).image_data_url}
                                      alt="Current Scene"
                                      style={{ width: 70, height: 40, objectFit: 'cover', borderRadius: 4, border: '1px solid rgba(255,255,255,0.2)' }}
                                    />
                                  )}
                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-emerald)', display: 'flex', alignItems: 'center', gap: 6 }}>
                                      <span>SCENE #{activeScene?.scene_number || 1}</span>
                                      <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({activeScene?.narration_text?.split(' ').length || 0} words)</span>
                                    </div>
                                    <div style={{ fontSize: 12, color: 'var(--text-primary)', marginTop: 2, fontWeight: 500 }}>
                                      "{activeScene?.narration_text}"
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Interactive Word-by-Word Teleprompter */}
                            <div style={{
                              maxHeight: 180,
                              overflowY: 'auto',
                              background: 'rgba(0,0,0,0.4)',
                              borderRadius: 'var(--radius-md)',
                              padding: 12,
                              border: '1px solid var(--border-subtle)',
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 6
                            }}>
                              {wordTimestampsList.length > 0 ? (
                                wordTimestampsList.map((w: any, idx: number) => {
                                  const wStart = w.start_seconds ?? w.start ?? 0;
                                  const wEnd = w.end_seconds ?? w.end ?? 0;
                                  const isSpoken = videoCurrentTime >= wStart && videoCurrentTime <= wEnd;
                                  const hasPassed = videoCurrentTime > wEnd;

                                  return (
                                    <span
                                      key={idx}
                                      onClick={() => {
                                        if (videoRef.current) {
                                          videoRef.current.currentTime = wStart;
                                          videoRef.current.play();
                                        }
                                      }}
                                      style={{
                                        padding: '3px 7px',
                                        borderRadius: 4,
                                        fontSize: 12,
                                        fontFamily: "'JetBrains Mono', monospace",
                                        cursor: 'pointer',
                                        transition: 'all 0.1s ease',
                                        background: isSpoken ? 'var(--accent-emerald)' : hasPassed ? 'rgba(255,255,255,0.06)' : 'transparent',
                                        color: isSpoken ? '#000000' : hasPassed ? 'var(--text-primary)' : 'var(--text-muted)',
                                        fontWeight: isSpoken ? 700 : 400,
                                        border: isSpoken ? '1px solid #ffffff' : '1px solid transparent'
                                      }}
                                      title={`[${wStart.toFixed(2)}s - ${wEnd.toFixed(2)}s] Click to seek video`}
                                    >
                                      {w.word}
                                    </span>
                                  );
                                })
                              ) : (
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', width: '100%', textAlign: 'center', padding: 8 }}>
                                  "{activeProject.full_narration}"
                                </div>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                            <button
                              onClick={downloadRenderedVideoMp4}
                              className="btn-primary"
                              style={{ flex: 1, padding: 14, background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' }}
                            >
                              <Download style={{ width: 16, height: 16 }} />
                              <span>Download Explainer Video (.mp4)</span>
                            </button>
                            <button
                              onClick={handleDiscardRenderedVideo}
                              className="btn-secondary"
                              style={{ padding: '14px 20px', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#f87171', background: 'rgba(239, 68, 68, 0.08)' }}
                              title="Delete current video and re-render"
                            >
                              <Trash2 style={{ width: 16, height: 16 }} />
                              <span>Delete & Re-render</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
