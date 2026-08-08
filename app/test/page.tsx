'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, Sparkles, Download, Image as ImageIcon, Loader2, X, ChevronDown, Wand2, Clock, RotateCcw } from 'lucide-react';
import Link from 'next/link';

// Full List of Supported Image Generation Models (Puter.js + Pollinations AI + Google Flow CDP)
const IMAGE_MODELS = [
  // 🚀 Google Flow + ZAPI FLOW CDP Automation (Zero Copy-Paste, Zero Ban Risk)
  { id: 'google-flow/zapi-cdp', name: 'Google Flow (ZAPI FLOW CDP Auto-Sync)', provider: 'Google Flow FX', badge: '🛡️ Zero Ban Risk', isZapiFlowCDP: true },

  // 🌐 Pollinations AI (100% Free Unlimited, No Login, No Credits Limit)
  { id: 'pollinations/flux', name: 'FLUX.1 Schnell (Pollinations)', provider: 'Pollinations AI', badge: '♾️ Free Unlimited', isPollinations: true, polModel: 'flux' },
  { id: 'pollinations/flux-realism', name: 'FLUX Realism (Pollinations)', provider: 'Pollinations AI', badge: '♾️ Free Unlimited', isPollinations: true, polModel: 'flux-realism' },
  { id: 'pollinations/flux-anime', name: 'FLUX Anime / Art (Pollinations)', provider: 'Pollinations AI', badge: '♾️ Free Unlimited', isPollinations: true, polModel: 'flux-anime' },
  { id: 'pollinations/turbo', name: 'SDXL Turbo (Pollinations)', provider: 'Pollinations AI', badge: '⚡ Ultra Fast', isPollinations: true, polModel: 'turbo' },
  { id: 'pollinations/flux-3d', name: 'FLUX 3D Render (Pollinations)', provider: 'Pollinations AI', badge: '♾️ Free Unlimited', isPollinations: true, polModel: 'flux-3d' },

  // OpenAI (Puter.js)
  { id: 'openai/gpt-image-2', name: 'GPT Image 2', provider: 'OpenAI (Puter)', badge: '🔥 Popular' },
  { id: 'openai/gpt-image-1.5', name: 'GPT Image 1.5', provider: 'OpenAI', badge: '' },
  { id: 'openai/gpt-image-1-mini', name: 'GPT Image 1 Mini', provider: 'OpenAI', badge: '⚡ Fast' },

  // Google
  { id: 'google/gemini-3.1-flash-image-preview', name: 'Gemini 3.1 Flash Image', provider: 'Google', badge: '✨ New' },
  { id: 'google/gemini-3-pro-image-preview', name: 'Nano Banana Pro (Gemini 3)', provider: 'Google', badge: '✨ Gemini' },
  { id: 'google/gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image', provider: 'Google', badge: '' },
  { id: 'google/imagen-4.0-ultra', name: 'Imagen 4.0 Ultra', provider: 'Google', badge: '💎 Ultra' },
  { id: 'google/imagen-4.0-fast', name: 'Imagen 4.0 Fast', provider: 'Google', badge: '⚡ Fast' },
  { id: 'google/imagen-4.0', name: 'Imagen 4.0', provider: 'Google', badge: '' },

  // Black Forest Labs (FLUX)
  { id: 'black-forest-labs/flux-2-pro', name: 'FLUX.2 [pro]', provider: 'Black Forest Labs', badge: '🎨 Pro' },
  { id: 'black-forest-labs/flux-2-dev', name: 'FLUX.2 [dev]', provider: 'Black Forest Labs', badge: '' },
  { id: 'black-forest-labs/flux-2-max', name: 'FLUX.2 Max', provider: 'Black Forest Labs', badge: '💎 Max' },
  { id: 'black-forest-labs/flux-2-flex', name: 'FLUX.2 Flex', provider: 'Black Forest Labs', badge: '' },
  { id: 'black-forest-labs/flux.1-kontext-pro', name: 'FLUX Kontext Pro', provider: 'Black Forest Labs', badge: '' },
  { id: 'black-forest-labs/flux-1.1-pro', name: 'FLUX 1.1 Pro', provider: 'Black Forest Labs', badge: '' },
  { id: 'black-forest-labs/flux-schnell', name: 'FLUX Schnell', provider: 'Black Forest Labs', badge: '⚡ Speed' },

  // xAI (Grok)
  { id: 'x-ai/grok-imagine-image-quality', name: 'Grok Imagine HQ', provider: 'xAI', badge: '💎 Quality' },
  { id: 'x-ai/grok-imagine-image', name: 'Grok Imagine', provider: 'xAI', badge: '' },

  // Ideogram & Leonardo
  { id: 'ideogram/ideogram-3.0', name: 'Ideogram 3.0', provider: 'Ideogram', badge: '🔤 Text' },
  { id: 'leonardoai/lucid-origin', name: 'Lucid Origin', provider: 'Leonardo AI', badge: '' },
  { id: 'leonardoai/phoenix-1.0', name: 'Phoenix 1.0', provider: 'Leonardo AI', badge: '' },

  // Stability AI & SD
  { id: 'stabilityai/stable-diffusion-3-medium', name: 'Stable Diffusion 3', provider: 'Stability AI', badge: '' },
  { id: 'stabilityai/stable-diffusion-xl-base-1.0', name: 'SDXL 1.0', provider: 'Stability AI', badge: '' },
  { id: 'lykon/dreamshaper', name: 'DreamShaper', provider: 'Lykon', badge: '' },

  // Qwen (Alibaba)
  { id: 'qwen/qwen-image-2.0-pro', name: 'Qwen Image 2.0 Pro', provider: 'Qwen', badge: '' },
  { id: 'qwen/qwen-image-2.0', name: 'Qwen Image 2.0', provider: 'Qwen', badge: '' },

  // ByteDance & Wan
  { id: 'bytedance-seed/seedream-4.0', name: 'Seedream 4.0', provider: 'ByteDance', badge: '' },
  { id: 'wan-ai/wan2.6-image', name: 'Wan 2.6 Image', provider: 'Wan AI', badge: '' },

  // RunDiffusion & HiDream
  { id: 'rundiffusion/juggernaut-pro-flux', name: 'Juggernaut Pro FLUX', provider: 'RunDiffusion', badge: '' },
  { id: 'hidream-ai/hidream-i1-full', name: 'HiDream i1 Full', provider: 'HiDream AI', badge: '' },
];

interface GeneratedImage {
  id: string;
  prompt: string;
  model: string;
  modelName: string;
  imageUrl: string;
  timestamp: number;
  duration: number;
}

declare global {
  interface Window {
    puter: {
      ai: {
        txt2img: (prompt: string, options?: { model?: string; quality?: string }) => Promise<HTMLImageElement>;
      };
    };
  }
}

export default function PuterImageGenPage() {
  const [prompt, setPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState(IMAGE_MODELS[0].id);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isPuterLoaded, setIsPuterLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load Puter.js SDK
  useEffect(() => {
    if (typeof window !== 'undefined' && window.puter) {
      setIsPuterLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://js.puter.com/v2/';
    script.async = true;
    script.onload = () => {
      setIsPuterLoaded(true);
    };
    script.onerror = () => {
      setError('Failed to load Puter.js SDK. Check your internet connection.');
    };
    document.head.appendChild(script);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowModelDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectedModelInfo = IMAGE_MODELS.find(m => m.id === selectedModel) || IMAGE_MODELS[0];

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || isGenerating) return;
    if (!selectedModelInfo.isPollinations && !isPuterLoaded) return;

    setIsGenerating(true);
    setError(null);
    setElapsedTime(0);

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    // Send START log to Next.js terminal
    fetch('/api/log-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'START',
        prompt,
        model: selectedModelInfo.isPollinations ? `${selectedModelInfo.name} (Pollinations AI Direct)` : selectedModel,
      }),
    }).catch(() => { });

    try {
      let imageUrl = '';

      if (selectedModelInfo.isZapiFlowCDP) {
        // Trigger CDP Automation to ZAPI FLOW Side Panel
        const res = await fetch('/api/automate-zapi-flow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompts: [prompt], port: 9222 }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to inject prompt into ZAPI FLOW');

        // Poll Downloads folder for newly saved Google Flow image
        const sinceTime = Date.now() - 3000;
        let foundUrl = '';

        for (let i = 0; i < 20; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const syncRes = await fetch(`/api/sync-downloads?since=${sinceTime}`);
          const syncData = await syncRes.json();
          if (syncData.images && syncData.images.length > 0) {
            foundUrl = syncData.images[0].base64Url;
            break;
          }
        }

        if (!foundUrl) {
          throw new Error('Prompt injected into ZAPI FLOW! Ensure ZAPI FLOW auto-downloads images to your Downloads folder.');
        }

        imageUrl = foundUrl;
      } else if (selectedModelInfo.isPollinations) {
        // Pollinations AI (100% Free Unlimited, No Login, No Credits Limit)
        const seed = Math.floor(Math.random() * 1000000);
        const polModel = selectedModelInfo.polModel || 'flux';
        imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?model=${polModel}&width=1024&height=1024&seed=${seed}&nologo=true`;

        // Preload image to measure actual network generation speed
        await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Pollinations AI image generation timed out. Try again!'));
          img.src = imageUrl;
        });
      } else {
        // Puter.js SDK
        const imgElement = await window.puter.ai.txt2img(prompt, {
          model: selectedModel,
        });
        imageUrl = imgElement.src;
      }

      const duration = Math.round(((Date.now() - startTime) / 1000) * 10) / 10;

      // Send SUCCESS log to Next.js terminal
      fetch('/api/log-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'SUCCESS',
          prompt,
          model: selectedModelInfo.name,
          duration,
          imageUrl,
        }),
      }).catch(() => { });

      const newImage: GeneratedImage = {
        id: `img_${Date.now()}`,
        prompt,
        model: selectedModel,
        modelName: selectedModelInfo.name,
        imageUrl,
        timestamp: Date.now(),
        duration,
      };

      setGeneratedImages(prev => [newImage, ...prev]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Image generation failed. Try a different model or prompt.';
      console.error('Image generation error:', err);
      setError(message);

      // Send ERROR log to Next.js terminal
      fetch('/api/log-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'ERROR',
          prompt,
          model: selectedModelInfo.name,
          error: message,
        }),
      }).catch(() => { });
    } finally {
      setIsGenerating(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [prompt, selectedModel, isPuterLoaded, isGenerating, selectedModelInfo]);

  const handleDownload = (imageUrl: string, promptText: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `puter-${promptText.slice(0, 30).replace(/\s+/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleRemove = (id: string) => {
    setGeneratedImages(prev => prev.filter(img => img.id !== id));
  };

  const SAMPLE_PROMPTS = [
    'A cyberpunk city at night with neon lights reflecting on wet streets',
    'An astronaut riding a horse on the moon, photorealistic',
    'A cozy coffee shop in autumn with warm golden lighting',
    'An underwater palace made of coral and glass, fantasy art',
    'A futuristic sports car driving through a desert at sunset',
    'A magical forest with glowing mushrooms and fireflies',
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-dark)', color: 'var(--text-primary)' }}>
      {/* Top Bar */}
      <div
        style={{
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          background: 'rgba(12, 14, 24, 0.8)',
          backdropFilter: 'blur(12px)',
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}
      >
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link href="/" className="btn-ghost" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <ArrowLeft style={{ width: 14, height: 14 }} />
            Back to Studio
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 8, height: 8, borderRadius: '50%',
                background: isPuterLoaded ? '#10b981' : '#f59e0b',
                boxShadow: isPuterLoaded ? '0 0 8px #10b981' : '0 0 8px #f59e0b',
              }}
            />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {isPuterLoaded ? 'Puter.js Ready' : 'Loading SDK...'}
            </span>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px' }}>
        {/* Hero Header */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(124, 92, 252, 0.1)', border: '1px solid rgba(124, 92, 252, 0.2)', borderRadius: 20, padding: '6px 16px', marginBottom: 16 }}>
            <Wand2 style={{ width: 14, height: 14, color: '#7c5cfc' }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: '#a78bfa' }}>Powered by Puter.js — Free &amp; Unlimited</span>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.03em', marginBottom: 8, background: 'linear-gradient(135deg, #ffffff 0%, #a78bfa 50%, #7c5cfc 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            AI Image Generation Playground
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', maxWidth: 560, margin: '0 auto' }}>
            Generate stunning images using GPT Image, Gemini, FLUX, Stable Diffusion and more. No API keys needed.
          </p>
        </div>

        {/* Main Generation Card */}
        <div
          style={{
            background: 'rgba(12, 14, 24, 0.85)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            borderRadius: 20,
            padding: 28,
            marginBottom: 32,
            position: 'relative',
            overflow: 'visible',
            zIndex: 10,
          }}
        >
          {/* Ambient Glow */}
          <div style={{ position: 'absolute', top: -60, right: -60, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(124, 92, 252, 0.08) 0%, transparent 70%)', pointerEvents: 'none' }} />

          {/* Prompt Input */}
          <div style={{ position: 'relative', marginBottom: 20 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>
              Describe your image
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A peaceful mountain landscape at sunset with golden light..."
              rows={3}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  handleGenerate();
                }
              }}
              style={{
                width: '100%',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 12,
                padding: '14px 16px',
                fontSize: 14,
                color: '#fff',
                resize: 'vertical',
                outline: 'none',
                fontFamily: 'inherit',
                lineHeight: 1.6,
                transition: 'border-color 0.2s ease',
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = 'rgba(124, 92, 252, 0.4)'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)'; }}
            />
            <span style={{ position: 'absolute', bottom: 8, right: 12, fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>
              Ctrl+Enter to generate
            </span>
          </div>

          {/* Sample Prompts */}
          <div style={{ marginBottom: 20 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, display: 'block' }}>Try a sample:</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SAMPLE_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  onClick={() => setPrompt(sp)}
                  style={{
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: 8,
                    padding: '6px 12px',
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: 260,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(124, 92, 252, 0.1)';
                    e.currentTarget.style.borderColor = 'rgba(124, 92, 252, 0.3)';
                    e.currentTarget.style.color = '#a78bfa';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                    e.currentTarget.style.color = 'var(--text-muted)';
                  }}
                >
                  {sp.length > 45 ? sp.slice(0, 45) + '…' : sp}
                </button>
              ))}
            </div>
          </div>

          {/* Model Selector + Generate Button Row */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
            {/* Model Dropdown */}
            <div ref={dropdownRef} style={{ position: 'relative', flex: 1 }}>
              <button
                onClick={() => setShowModelDropdown(!showModelDropdown)}
                style={{
                  width: '100%',
                  height: '100%',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: 12,
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  color: '#fff',
                  fontSize: 13,
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Model</span>
                  <span style={{ fontWeight: 600 }}>
                    {selectedModelInfo.name}
                    {selectedModelInfo.badge && (
                      <span style={{ marginLeft: 8, fontSize: 10, opacity: 0.7 }}>{selectedModelInfo.badge}</span>
                    )}
                  </span>
                </div>
                <ChevronDown style={{ width: 16, height: 16, color: 'var(--text-muted)', transform: showModelDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
              </button>

              {/* Dropdown Menu */}
              {showModelDropdown && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    right: 0,
                    background: 'rgb(18, 20, 32)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: 14,
                    padding: 6,
                    zIndex: 100,
                    maxHeight: 340,
                    overflowY: 'auto',
                    boxShadow: '0 16px 48px rgba(0,0,0,0.5)',
                  }}
                >
                  {IMAGE_MODELS.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => { setSelectedModel(model.id); setShowModelDropdown(false); }}
                      style={{
                        width: '100%',
                        background: selectedModel === model.id ? 'rgba(124, 92, 252, 0.12)' : 'transparent',
                        border: selectedModel === model.id ? '1px solid rgba(124, 92, 252, 0.25)' : '1px solid transparent',
                        borderRadius: 10,
                        padding: '10px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        color: '#fff',
                        fontSize: 13,
                        transition: 'all 0.12s ease',
                        marginBottom: 2,
                      }}
                      onMouseEnter={(e) => {
                        if (selectedModel !== model.id) e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                      }}
                      onMouseLeave={(e) => {
                        if (selectedModel !== model.id) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
                        <span style={{ fontWeight: 600 }}>{model.name}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{model.provider}</span>
                      </div>
                      {model.badge && (
                        <span style={{ fontSize: 10, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.04)', padding: '2px 8px', borderRadius: 6 }}>
                          {model.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating || (!selectedModelInfo.isPollinations && !isPuterLoaded)}
              style={{
                minWidth: 200,
                background: isGenerating
                  ? 'rgba(124, 92, 252, 0.15)'
                  : 'linear-gradient(135deg, #7c5cfc 0%, #a78bfa 100%)',
                border: '1px solid rgba(124, 92, 252, 0.3)',
                borderRadius: 12,
                padding: '14px 28px',
                color: '#fff',
                fontSize: 14,
                fontWeight: 700,
                cursor: isGenerating || !prompt.trim() ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                transition: 'all 0.2s ease',
                opacity: !prompt.trim() || (!selectedModelInfo.isPollinations && !isPuterLoaded) ? 0.5 : 1,
              }}
            >
              {isGenerating ? (
                <>
                  <Loader2 style={{ width: 18, height: 18, animation: 'spin 1s linear infinite' }} />
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                    <span>Generating...</span>
                    <span style={{ fontSize: 11, fontWeight: 400, opacity: 0.7 }}>{elapsedTime}s elapsed</span>
                  </div>
                </>
              ) : (
                <>
                  <Sparkles style={{ width: 18, height: 18 }} />
                  Generate Image
                </>
              )}
            </button>
          </div>

          {/* Error Display */}
          {error && (
            <div style={{
              marginTop: 14,
              padding: '10px 14px',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: 10,
              fontSize: 12,
              color: '#f87171',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <X style={{ width: 14, height: 14, flexShrink: 0 }} />
              {error}
            </div>
          )}
        </div>

        {/* Generated Images Gallery */}
        {generatedImages.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ImageIcon style={{ width: 18, height: 18, color: '#7c5cfc' }} />
                Generated Images
                <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-muted)' }}>({generatedImages.length})</span>
              </h2>
              <button
                onClick={() => setGeneratedImages([])}
                style={{
                  background: 'none',
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 8,
                  padding: '6px 12px',
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <RotateCcw style={{ width: 12, height: 12 }} />
                Clear All
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
              {generatedImages.map((img) => (
                <div
                  key={img.id}
                  style={{
                    background: 'rgba(12, 14, 24, 0.85)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: 16,
                    overflow: 'hidden',
                    transition: 'border-color 0.2s ease',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(124, 92, 252, 0.25)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)'; }}
                >
                  {/* Image */}
                  <div style={{ position: 'relative', aspectRatio: '1 / 1', overflow: 'hidden', background: '#0a0c14' }}>
                    <img
                      src={img.imageUrl}
                      alt={img.prompt}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />

                    {/* Overlay Actions */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0, left: 0, right: 0, bottom: 0,
                        background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 50%)',
                        display: 'flex',
                        alignItems: 'flex-end',
                        justifyContent: 'flex-end',
                        padding: 12,
                        gap: 8,
                        opacity: 0,
                        transition: 'opacity 0.2s ease',
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.opacity = '0'; }}
                    >
                      <button
                        onClick={() => handleDownload(img.imageUrl, img.prompt)}
                        style={{
                          background: 'rgba(255,255,255,0.15)',
                          backdropFilter: 'blur(8px)',
                          border: '1px solid rgba(255,255,255,0.2)',
                          borderRadius: 10,
                          padding: '8px 12px',
                          color: '#fff',
                          fontSize: 12,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Download style={{ width: 14, height: 14 }} />
                        Download
                      </button>
                      <button
                        onClick={() => handleRemove(img.id)}
                        style={{
                          background: 'rgba(239, 68, 68, 0.2)',
                          backdropFilter: 'blur(8px)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          borderRadius: 10,
                          padding: '8px',
                          color: '#f87171',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <X style={{ width: 14, height: 14 }} />
                      </button>
                    </div>
                  </div>

                  {/* Image Meta */}
                  <div style={{ padding: '14px 16px' }}>
                    <p style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.5, marginBottom: 10, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                      {img.prompt}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 11, color: '#a78bfa', background: 'rgba(124, 92, 252, 0.1)', padding: '3px 10px', borderRadius: 6, fontWeight: 600 }}>
                        {img.modelName}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock style={{ width: 11, height: 11 }} />
                        {img.duration}s
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {generatedImages.length === 0 && !isGenerating && (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(124, 92, 252, 0.08)', border: '1px solid rgba(124, 92, 252, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <ImageIcon style={{ width: 28, height: 28, color: '#7c5cfc' }} />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>No images generated yet</h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 360, margin: '0 auto' }}>
              Enter a prompt above and click Generate to create your first AI-powered image.
            </p>
          </div>
        )}
      </div>

      {/* Spin animation for loader */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
