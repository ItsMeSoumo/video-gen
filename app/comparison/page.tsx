'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Search,
  Video,
  Mic,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Play,
  Download,
  Terminal,
  ArrowRight,
  RefreshCw,
  Sliders,
  Layers,
  FileText,
  User,
  ArrowLeft,
  ChevronRight,
  HelpCircle,
  Zap,
} from 'lucide-react';
import {
  ComparisonPose,
  ActiveTopicFocus,
  ComparisonScene,
  ComparisonScriptResult,
  StockImageSearchResult,
} from '@/types/comparison';

export default function ComparisonStudioPage() {
  // Topics & General Config
  const [topicA, setTopicA] = useState('Turbo Charger');
  const [topicB, setTopicB] = useState('Super Charger');

  // Images for Topic A and Topic B
  const [imageAUrl, setImageAUrl] = useState<string>('');
  const [imageBUrl, setImageBUrl] = useState<string>('');

  // Image search states
  const [searchQueryA, setSearchQueryA] = useState('Turbo Charger');
  const [searchQueryB, setSearchQueryB] = useState('Super Charger');
  const [searchResultsA, setSearchResultsA] = useState<StockImageSearchResult[]>([]);
  const [searchResultsB, setSearchResultsB] = useState<StockImageSearchResult[]>([]);
  const [isSearchingA, setIsSearchingA] = useState(false);
  const [isSearchingB, setIsSearchingB] = useState(false);

  // Character pose image custom overrides (base64 data URLs)
  const [customPoses, setCustomPoses] = useState<Partial<Record<ComparisonPose, string>>>({});

  // Script & Scenes
  const [scriptResult, setScriptResult] = useState<ComparisonScriptResult | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);

  // Audio / TTS Voiceover
  const [selectedVoice, setSelectedVoice] = useState('Puck');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);

  // Video Rendering & Result
  const [isRenderingVideo, setIsRenderingVideo] = useState(false);
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [renderedVideoStats, setRenderedVideoStats] = useState<{ duration: number; sizeMb: string } | null>(null);

  // Real-time Event Terminal Logs
  const [logs, setLogs] = useState<string[]>([
    `[${new Date().toLocaleTimeString()}] 🚀 Comparison Studio Ready. Enter Topic A & Topic B to begin.`,
  ]);

  const appendLog = (msg: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  // 1. Stock Image Search Handler
  const handleSearchImages = async (target: 'A' | 'B') => {
    const query = target === 'A' ? searchQueryA : searchQueryB;
    if (!query.trim()) return;

    if (target === 'A') setIsSearchingA(true);
    else setIsSearchingB(true);

    appendLog(`Searching stock images for Topic ${target}: "${query}"...`);

    try {
      const res = await fetch('/api/search-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (target === 'A') {
          setSearchResultsA(data.images);
          if (data.images.length > 0 && !imageAUrl) {
            setImageAUrl(data.images[0].fullUrl);
          }
        } else {
          setSearchResultsB(data.images);
          if (data.images.length > 0 && !imageBUrl) {
            setImageBUrl(data.images[0].fullUrl);
          }
        }
        appendLog(`Found ${data.images.length} image options for Topic ${target}`);
      } else {
        appendLog(`⚠️ Image search failed for Topic ${target}: ${data.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      appendLog(`❌ Image search error: ${err?.message || err}`);
    } finally {
      if (target === 'A') setIsSearchingA(false);
      else setIsSearchingB(false);
    }
  };

  // 2. Custom Character Pose File Upload Handler
  const handlePoseUpload = (pose: ComparisonPose, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setCustomPoses((prev) => ({ ...prev, [pose]: dataUrl }));
      appendLog(`Custom character pose image uploaded for "${pose}"`);
    };
    reader.readAsDataURL(file);
  };

  // 3. Comparison Script Generation
  const handleGenerateScript = async () => {
    if (!topicA.trim() || !topicB.trim()) {
      alert('Please enter both Topic A and Topic B');
      return;
    }

    setIsGeneratingScript(true);
    appendLog(`Generating AI Comparison script for "${topicA}" vs "${topicB}"...`);

    try {
      const res = await fetch('/api/comparison/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic_a: topicA, topic_b: topicB }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setScriptResult(data.result);
        if (data.log) {
          data.log.forEach((l: string) => setLogs((prev) => [...prev, l]));
        }
        appendLog(`✅ Generated script with ${data.result.scenes.length} micro-scenes!`);
      } else {
        appendLog(`❌ Script generation failed: ${data.error || data.details}`);
        alert(`Script generation error: ${data.error || data.details}`);
      }
    } catch (err: any) {
      appendLog(`❌ Script API exception: ${err?.message || err}`);
    } finally {
      setIsGeneratingScript(false);
    }
  };

  // 4. Update Scene Pose or Active Topic
  const updateScenePose = (index: number, newPose: ComparisonPose) => {
    if (!scriptResult) return;
    const updated = [...scriptResult.scenes];
    updated[index].character_pose = newPose;
    setScriptResult({ ...scriptResult, scenes: updated });
    appendLog(`Updated Scene #${index + 1} character pose to "${newPose}"`);
  };

  const updateSceneTopicFocus = (index: number, newFocus: ActiveTopicFocus) => {
    if (!scriptResult) return;
    const updated = [...scriptResult.scenes];
    updated[index].active_topic = newFocus;
    setScriptResult({ ...scriptResult, scenes: updated });
    appendLog(`Updated Scene #${index + 1} topic focus to "${newFocus}"`);
  };

  // 5. Generate Voiceover TTS Audio
  const handleGenerateVoiceover = async () => {
    if (!scriptResult) return;
    setIsGeneratingAudio(true);
    appendLog(`Synthesizing voiceover audio using voice "${selectedVoice}"...`);

    try {
      const res = await fetch('/api/generate-voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: scriptResult.full_narration,
          voice: selectedVoice,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setAudioUrl(data.audio_url);
        appendLog(`✅ Voiceover WAV generated successfully (${(data.size_bytes / 1024).toFixed(1)} KB)`);
      } else {
        appendLog(`❌ Voiceover generation failed: ${data.error || data.details}`);
        alert(`Voiceover generation error: ${data.error || data.details}`);
      }
    } catch (err: any) {
      appendLog(`❌ Voiceover API exception: ${err?.message || err}`);
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  // 6. Full Video Rendering Pipeline
  const handleRenderVideo = async () => {
    if (!scriptResult) {
      alert('Please generate script first');
      return;
    }

    if (!audioUrl) {
      alert('Please generate voiceover audio first');
      return;
    }

    setIsRenderingVideo(true);
    appendLog(`Starting FFmpeg 9:16 vertical comparison video rendering pipeline...`);

    try {
      const res = await fetch('/api/comparison/render-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic_a: topicA,
          topic_b: topicB,
          image_a_url: imageAUrl,
          image_b_url: imageBUrl,
          scenes: scriptResult.scenes,
          audio_base64: audioUrl,
          character_poses: customPoses,
        }),
      });

      const data = await res.json();
      if (data.logs) {
        data.logs.forEach((l: string) => setLogs((prev) => [...prev, l]));
      }

      if (res.ok && data.success) {
        setRenderedVideoUrl(data.video_url);
        setRenderedVideoStats({
          duration: data.duration_seconds,
          sizeMb: (data.size_bytes / (1024 * 1024)).toFixed(2),
        });
        appendLog(`🎉 Video render finished cleanly! Video size: ${(data.size_bytes / (1024 * 1024)).toFixed(2)} MB`);
      } else {
        appendLog(`❌ Video render error: ${data.error || data.details}`);
        alert(`Render error: ${data.error || data.details}`);
      }
    } catch (err: any) {
      appendLog(`❌ Render pipeline exception: ${err?.message || err}`);
    } finally {
      setIsRenderingVideo(false);
    }
  };

  const poseDetails: { key: ComparisonPose; label: string; description: string }[] = [
    { key: 'point_left', label: '1. Point Left', description: 'Points up-left finger at Topic A' },
    { key: 'point_right', label: '2. Point Right', description: 'Points up-right finger at Topic B' },
    { key: 'questioning', label: '3. Questioning', description: 'Scratching chin with question mark' },
    { key: 'explain_left', label: '4. Explain Left', description: 'Gesturing open hand towards Topic A' },
    { key: 'explain_right', label: '5. Explain Right', description: 'Gesturing open hand towards Topic B' },
  ];

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 font-sans selection:bg-cyan-500 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-[#0c1222]/90 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-cyan-400 transition-colors bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-800"
          >
            <ArrowLeft className="w-4 h-4" /> Main Studio
          </Link>
          <div className="h-5 w-px bg-slate-800" />
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white leading-none">Character Comparison Studio</h1>
              <p className="text-xs text-slate-400 mt-0.5">Fixed 9:16 Vertical Template with 5-Pose Animation Engine</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" /> 9:16 Vertical Shorts
          </span>
        </div>
      </header>

      {/* Main Grid Workspace */}
      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form Controls & Configurations (7 Cols) */}
        <div className="lg:col-span-7 space-y-8">
          {/* SECTION 1: Topic A vs Topic B Setup */}
          <section className="bg-[#0f172a]/90 rounded-2xl p-6 border border-slate-800 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-cyan-500/20 text-cyan-400 font-bold text-xs flex items-center justify-center border border-cyan-500/30">
                  1
                </span>
                <h2 className="font-bold text-base text-white">Compare Topics & Search Subject Images</h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Topic A Input */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Topic A (Left Subject)</span>
                  <span className="text-[10px] text-cyan-400 font-mono">Poses: 1 & 4</span>
                </label>
                <input
                  type="text"
                  value={topicA}
                  onChange={(e) => {
                    setTopicA(e.target.value);
                    setSearchQueryA(e.target.value);
                  }}
                  placeholder="e.g. Turbo Charger"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 text-sm"
                />
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={searchQueryA}
                    onChange={(e) => setSearchQueryA(e.target.value)}
                    placeholder="Search stock query"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
                  />
                  <button
                    onClick={() => handleSearchImages('A')}
                    disabled={isSearchingA}
                    className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium flex items-center gap-1 transition-colors disabled:opacity-50"
                  >
                    {isSearchingA ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Search
                  </button>
                </div>
              </div>

              {/* Topic B Input */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Topic B (Right Subject)</span>
                  <span className="text-[10px] text-indigo-400 font-mono">Poses: 2 & 5</span>
                </label>
                <input
                  type="text"
                  value={topicB}
                  onChange={(e) => {
                    setTopicB(e.target.value);
                    setSearchQueryB(e.target.value);
                  }}
                  placeholder="e.g. Super Charger"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 text-sm"
                />
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={searchQueryB}
                    onChange={(e) => setSearchQueryB(e.target.value)}
                    placeholder="Search stock query"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
                  />
                  <button
                    onClick={() => handleSearchImages('B')}
                    disabled={isSearchingB}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1 transition-colors disabled:opacity-50"
                  >
                    {isSearchingB ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Search
                  </button>
                </div>
              </div>
            </div>

            {/* Selected Subject Images Preview & Stock Results */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* Selected Image A Preview */}
              <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-400">Selected Subject A Image:</span>
                  <label className="text-[10px] text-slate-400 hover:text-white cursor-pointer underline">
                    Upload Custom
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => setImageAUrl(ev.target?.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
                {imageAUrl ? (
                  <div className="relative h-28 w-full bg-slate-900 rounded-lg overflow-hidden border border-cyan-500/30 flex items-center justify-center p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageAUrl} alt={topicA} className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <div className="h-28 bg-slate-900/50 rounded-lg border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-500">
                    No image selected (Search or Upload)
                  </div>
                )}
                {/* Search Results A Carousel */}
                {searchResultsA.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1 pt-1 scrollbar-thin">
                    {searchResultsA.map((img) => (
                      <button
                        key={img.id}
                        onClick={() => setImageAUrl(img.fullUrl)}
                        className={`relative flex-shrink-0 w-12 h-12 rounded-md overflow-hidden border transition-all ${
                          imageAUrl === img.fullUrl ? 'border-cyan-400 ring-2 ring-cyan-500/40' : 'border-slate-800 opacity-60 hover:opacity-100'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.thumbnailUrl} alt={img.title} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Image B Preview */}
              <div className="p-3 bg-slate-950/70 rounded-xl border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-400">Selected Subject B Image:</span>
                  <label className="text-[10px] text-slate-400 hover:text-white cursor-pointer underline">
                    Upload Custom
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => setImageBUrl(ev.target?.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
                {imageBUrl ? (
                  <div className="relative h-28 w-full bg-slate-900 rounded-lg overflow-hidden border border-indigo-500/30 flex items-center justify-center p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageBUrl} alt={topicB} className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <div className="h-28 bg-slate-900/50 rounded-lg border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-500">
                    No image selected (Search or Upload)
                  </div>
                )}
                {/* Search Results B Carousel */}
                {searchResultsB.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1 pt-1 scrollbar-thin">
                    {searchResultsB.map((img) => (
                      <button
                        key={img.id}
                        onClick={() => setImageBUrl(img.fullUrl)}
                        className={`relative flex-shrink-0 w-12 h-12 rounded-md overflow-hidden border transition-all ${
                          imageBUrl === img.fullUrl ? 'border-indigo-400 ring-2 ring-indigo-500/40' : 'border-slate-800 opacity-60 hover:opacity-100'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.thumbnailUrl} alt={img.title} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={handleGenerateScript}
              disabled={isGeneratingScript}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {isGeneratingScript ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Generating AI Comparison Script...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> Generate Comparison Script with AI Poses
                </>
              )}
            </button>
          </section>

          {/* SECTION 2: 5-Pose Character Manager */}
          <section className="bg-[#0f172a]/90 rounded-2xl p-6 border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center border border-emerald-500/30">
                  2
                </span>
                <div>
                  <h2 className="font-bold text-base text-white">5 Character Pose Asset Manager</h2>
                  <p className="text-xs text-slate-400">Uses default SVG vectors or click to upload your custom PNG cutouts</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {poseDetails.map((pose) => (
                <div key={pose.key} className="p-2.5 bg-slate-950/80 rounded-xl border border-slate-800 space-y-2 text-center">
                  <span className="text-[11px] font-bold text-slate-300 block truncate">{pose.label}</span>
                  <div className="relative h-24 bg-slate-900 rounded-lg overflow-hidden border border-slate-800 flex items-center justify-center p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={customPoses[pose.key] || `/templates/character/${pose.key}.svg`}
                      alt={pose.label}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <label className="block w-full py-1 text-[10px] bg-slate-900 hover:bg-slate-800 text-slate-300 rounded border border-slate-800 cursor-pointer transition-colors">
                    Upload PNG
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handlePoseUpload(pose.key, file);
                      }}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 3: AI Script & Scene Character Pose Timeline */}
          {scriptResult && (
            <section className="bg-[#0f172a]/90 rounded-2xl p-6 border border-slate-800 shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-indigo-500/20 text-indigo-400 font-bold text-xs flex items-center justify-center border border-indigo-500/30">
                    3
                  </span>
                  <div>
                    <h2 className="font-bold text-base text-white">{scriptResult.title}</h2>
                    <p className="text-xs text-slate-400">{scriptResult.scenes.length} Micro-scenes with Pose & Topic Focus Tags</p>
                  </div>
                </div>
              </div>

              {/* Scenes Breakdown Cards */}
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 scrollbar-thin">
                {scriptResult.scenes.map((scene, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-slate-950/70 rounded-xl border border-slate-800/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 flex-1">
                      <span className="w-6 h-6 rounded bg-slate-900 text-cyan-400 font-bold text-xs flex items-center justify-center border border-slate-800 flex-shrink-0 mt-0.5">
                        #{scene.scene_number}
                      </span>
                      <div>
                        <p className="text-xs text-slate-200 font-medium leading-relaxed">&ldquo;{scene.narration_text}&rdquo;</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0 w-full sm:w-auto justify-end border-t sm:border-t-0 border-slate-800/60 pt-2 sm:pt-0">
                      {/* Active Topic Selector */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[9px] text-slate-500 uppercase font-bold">Focus</span>
                        <select
                          value={scene.active_topic}
                          onChange={(e) => updateSceneTopicFocus(idx, e.target.value as ActiveTopicFocus)}
                          className="text-xs bg-slate-900 border border-slate-800 text-slate-200 rounded px-2 py-1 focus:outline-none"
                        >
                          <option value="A">Topic A (Left)</option>
                          <option value="B">Topic B (Right)</option>
                          <option value="BOTH">Both (Top)</option>
                        </select>
                      </div>

                      {/* Character Pose Selector */}
                      <div className="flex flex-col gap-1">
                        <span className="text-[9px] text-slate-500 uppercase font-bold">Character Pose</span>
                        <select
                          value={scene.character_pose}
                          onChange={(e) => updateScenePose(idx, e.target.value as ComparisonPose)}
                          className="text-xs bg-slate-900 border border-cyan-500/40 text-cyan-300 font-semibold rounded px-2 py-1 focus:outline-none"
                        >
                          {poseDetails.map((p) => (
                            <option key={p.key} value={p.key}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* TTS Voiceover Synthesis Controls */}
              <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <span className="text-xs text-slate-400 font-medium">TTS Voice:</span>
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="text-xs bg-slate-950 border border-slate-800 text-slate-200 rounded-lg px-3 py-1.5"
                  >
                    <option value="Puck">Puck (Energetic Male)</option>
                    <option value="Charon">Charon (Deep Male)</option>
                    <option value="Kore">Kore (Clear Female)</option>
                    <option value="Fenrir">Fenrir (Bold Male)</option>
                    <option value="Aoede">Aoede (Smooth Female)</option>
                  </select>

                  <button
                    onClick={handleGenerateVoiceover}
                    disabled={isGeneratingAudio}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-400 border border-cyan-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {isGeneratingAudio ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
                    Synthesize Audio
                  </button>
                </div>

                {audioUrl && (
                  <audio controls src={audioUrl} className="h-8 w-full sm:w-48 bg-slate-950 rounded-lg" />
                )}
              </div>
            </section>
          )}

          {/* SECTION 4: Final Video Render Command */}
          {scriptResult && audioUrl && (
            <section className="bg-gradient-to-r from-cyan-950/40 via-slate-900 to-indigo-950/40 rounded-2xl p-6 border border-cyan-500/30 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-white">Render 9:16 Vertical Video</h3>
                  <p className="text-xs text-slate-400">Composites FFmpeg frames, middle ASS subtitles & voiceover track</p>
                </div>
                <button
                  onClick={handleRenderVideo}
                  disabled={isRenderingVideo}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-sm shadow-xl shadow-cyan-500/30 flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  {isRenderingVideo ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Rendering FFmpeg Video...
                    </>
                  ) : (
                    <>
                      <Video className="w-4 h-4" /> Render Comparison Video
                    </>
                  )}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Live Terminal Log Stream & Video Player (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Rendered MP4 Video Preview Player */}
          <div className="bg-[#0f172a]/90 rounded-2xl p-5 border border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-cyan-400" /> Video Preview (9:16 Shorts)
              </h3>
              {renderedVideoStats && (
                <span className="text-[11px] text-cyan-400 font-mono">
                  {renderedVideoStats.duration}s | {renderedVideoStats.sizeMb} MB
                </span>
              )}
            </div>

            {renderedVideoUrl ? (
              <div className="space-y-3">
                <div className="relative aspect-[9/16] max-w-[280px] mx-auto bg-black rounded-xl overflow-hidden shadow-2xl border border-cyan-500/40">
                  <video src={renderedVideoUrl} controls autoPlay className="w-full h-full object-contain" />
                </div>
                <a
                  href={renderedVideoUrl}
                  download={`${topicA}_vs_${topicB}_comparison.mp4`}
                  className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" /> Download MP4 Video
                </a>
              </div>
            ) : (
              <div className="aspect-[9/16] max-w-[280px] mx-auto bg-slate-950/80 rounded-xl border border-dashed border-slate-800 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center text-slate-600">
                  <Play className="w-6 h-6 ml-0.5" />
                </div>
                <p className="text-xs text-slate-500">Rendered comparison video preview will appear here</p>
              </div>
            )}
          </div>

          {/* Live Terminal Log Stream Panel */}
          <div className="bg-[#0b0f19] rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
            <div className="bg-[#0f172a] px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-slate-200">Execution Live Terminal Logs</span>
              </div>
              <button onClick={() => setLogs([])} className="text-[10px] text-slate-500 hover:text-slate-300">
                Clear
              </button>
            </div>

            <div className="p-4 h-80 overflow-y-auto font-mono text-[11px] leading-relaxed text-slate-300 space-y-1.5 scrollbar-thin">
              {logs.map((log, idx) => (
                <div
                  key={idx}
                  className={`${
                    log.includes('❌') || log.includes('ERROR')
                      ? 'text-red-400'
                      : log.includes('✅') || log.includes('🎉')
                      ? 'text-emerald-400'
                      : log.includes('⚠️')
                      ? 'text-yellow-400'
                      : 'text-slate-300'
                  }`}
                >
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
