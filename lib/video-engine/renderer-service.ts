import fs from 'fs';
import path from 'path';
import os from 'os';
import { VideoRenderConfig, VideoRenderResult } from './types';
import { generateAssSubtitleFile, getWordTimeSec } from './ass-subtitle-builder';
import { createPlaceholderDoodleCanvas } from './frame-composer';
import { executeFfmpegRender } from './ffmpeg-executor';

/**
 * Searches wordTimestamps for the exact occurrence of targetWords (up to 3 consecutive words)
 * starting from minStartIndex to prevent matching common words inside earlier scenes.
 */
function findWordSequenceIndex(wordTimestamps: any[], targetWords: string[], minStartIndex: number): number {
  if (!targetWords || targetWords.length === 0) return -1;

  const cleanTargets = targetWords.slice(0, 3).map((w) => w.toLowerCase().replace(/[^\w]/g, ''));
  if (cleanTargets.length === 0) return -1;

  for (let i = minStartIndex; i < wordTimestamps.length; i++) {
    const w0 = (wordTimestamps[i].word || '').toLowerCase().replace(/[^\w]/g, '');
    if (w0 === cleanTargets[0]) {
      if (cleanTargets.length === 1) return i;

      // Check second word
      if (i + 1 < wordTimestamps.length) {
        const w1 = (wordTimestamps[i + 1].word || '').toLowerCase().replace(/[^\w]/g, '');
        if (w1 === cleanTargets[1]) {
          if (cleanTargets.length === 2) return i;

          // Check third word
          if (i + 2 < wordTimestamps.length) {
            const w2 = (wordTimestamps[i + 2].word || '').toLowerCase().replace(/[^\w]/g, '');
            if (w2 === cleanTargets[2]) {
              return i;
            }
          } else {
            return i;
          }
        }
      }
    }
  }
  return -1;
}

/**
 * Calculates exact scene start times and durations directly aligned to speech narration pace & audio track length.
 * Prevents image scenes from transitioning prematurely before speech ends.
 */
/**
 * Calculates exact scene start times and durations directly aligned to speech narration pace & audio track length.
 * Prevents image scenes from transitioning prematurely before speech ends.
 */
export function alignSceneDurationsWithWhisper(scenes: any[], wordTimestamps: any[], measuredAudioDurationSec: number = 0) {
  if (!scenes || scenes.length === 0) return;

  const sceneWordCounts = scenes.map((s) => {
    const text = (s.narration_text || s.visual_description || '').trim();
    const words = text.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);
    return Math.max(1, words.length);
  });

  const totalWords = sceneWordCounts.reduce((a, b) => a + b, 0);

  let realTotalDuration = measuredAudioDurationSec > 0 ? measuredAudioDurationSec : 0;
  if (wordTimestamps && wordTimestamps.length > 0) {
    const lastW = wordTimestamps[wordTimestamps.length - 1];
    const lastEnd = getWordTimeSec(lastW, 'end');
    if (lastEnd > realTotalDuration) {
      realTotalDuration = lastEnd;
    }
  }

  if (realTotalDuration <= 0) {
    realTotalDuration = scenes.reduce((acc, s) => acc + (s.duration_seconds || s.duration_estimated || 3.0), 0);
  }

  console.log(`[Sync Engine] Total Audio Duration: ${realTotalDuration.toFixed(2)}s | Total Words: ${totalWords} across ${scenes.length} scenes`);

  let currentWordIdx = 0;
  let currentStartTime = 0;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    scene.start_time = parseFloat(currentStartTime.toFixed(2));

    const wordRatio = sceneWordCounts[i] / totalWords;
    const proportionalDuration = wordRatio * realTotalDuration;
    const minSceneDuration = Math.max(1.0, proportionalDuration * 0.7);

    let sceneEndTime: number;

    if (i < scenes.length - 1) {
      let matchedTime: number | null = null;

      if (wordTimestamps && wordTimestamps.length > 0) {
        const nextSceneScript = scenes[i + 1].narration_text || '';
        const nextWords = nextSceneScript.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);

        const minSearchIndex = currentWordIdx + Math.max(1, Math.floor(sceneWordCounts[i] * 0.4));
        const matchedIdx = findWordSequenceIndex(wordTimestamps, nextWords, minSearchIndex);

        if (matchedIdx !== -1) {
          const matchedW = wordTimestamps[matchedIdx];
          const nextSpeechStart = getWordTimeSec(matchedW, 'start');
          
          // Also check end time of scene i's last spoken word
          const prevWordIdx = Math.max(0, matchedIdx - 1);
          const prevW = wordTimestamps[prevWordIdx];
          const lastWordEnd = getWordTimeSec(prevW, 'end');

          // Ensure scene i frame stays active until its last word completes!
          const targetEndTime = Math.max(lastWordEnd, nextSpeechStart);

          if (targetEndTime > scene.start_time + minSceneDuration) {
            matchedTime = targetEndTime;
            currentWordIdx = matchedIdx;
          }
        }
      }

      if (matchedTime !== null && matchedTime > scene.start_time) {
        sceneEndTime = matchedTime;
      } else {
        sceneEndTime = scene.start_time + proportionalDuration;
      }
    } else {
      // Last scene stretches to the end of the voiceover audio track
      sceneEndTime = realTotalDuration;
    }

    const calculatedDuration = Math.max(1.0, sceneEndTime - scene.start_time);
    scene.duration_seconds = parseFloat(calculatedDuration.toFixed(2));
    scene.end_time = parseFloat((scene.start_time + scene.duration_seconds).toFixed(2));
    currentStartTime = scene.end_time;

    console.log(`[Sync Engine] Scene #${scene.scene_number}: Start=${scene.start_time}s, End=${scene.end_time}s, Duration=${scene.duration_seconds}s (Proportional Target: ${proportionalDuration.toFixed(2)}s)`);
  }
}

/**
 * Ensures word_timestamps exists. If missing, auto-fetches Groq Whisper timestamps on the fly.
 */
async function ensureWordTimestamps(audioBase64: string, existingTimestamps: any[]): Promise<any[]> {
  if (existingTimestamps && existingTimestamps.length > 0) {
    return existingTimestamps;
  }

  console.log('[Render Engine] No word_timestamps in payload. Auto-triggering Groq Whisper STT API...');

  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    console.warn('[Render Engine] GROQ_API_KEY missing in .env. Skipping auto-whisper.');
    return [];
  }

  try {
    const cleanBase64 = audioBase64.replace(/^data:audio\/\w+;base64,/, '');
    const audioBuffer = Buffer.from(cleanBase64, 'base64');

    const formData = new FormData();
    const blob = new Blob([audioBuffer], { type: 'audio/wav' });
    formData.append('file', blob, 'audio.wav');
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('response_format', 'verbose_json');
    formData.append('timestamp_granularities[]', 'word');

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${groqApiKey}` },
      body: formData,
    });

    if (response.ok) {
      const groqData = await response.json();
      const words = groqData.words || [];
      console.log(`[Render Engine] Auto-generated ${words.length} Whisper word timestamps on the fly!`);
      return words.map((w: any) => ({
        word: w.word,
        start_seconds: w.start,
        end_seconds: w.end,
        start_ms: Math.round(w.start * 1000),
        end_ms: Math.round(w.end * 1000),
      }));
    }
  } catch (err) {
    console.error('[Render Engine] Auto Whisper error:', err);
  }

  return [];
}

export async function renderVideoPipeline(options: VideoRenderConfig): Promise<VideoRenderResult> {
  const {
    scenes,
    audio_base64,
    aspect_ratio = '16:9',
    subtitle_config = {},
    word_timestamps = []
  } = options;

  if (!scenes || scenes.length === 0) {
    throw new Error('Video rendering requires at least 1 scene');
  }

  if (!audio_base64) {
    throw new Error('Video rendering requires audio_base64 voiceover input');
  }

  // Ensure word timestamps exist (auto-trigger Groq Whisper if user hasn't clicked tab 2 button!)
  const activeWordTimestamps = await ensureWordTimestamps(audio_base64, word_timestamps);

  // Decode audio buffer and calculate exact audio duration in seconds
  const cleanAudioBase64 = audio_base64.replace(/^data:audio\/\w+;base64,/, '');
  const audioBuffer = Buffer.from(cleanAudioBase64, 'base64');
  // For 24kHz 16-bit mono WAV, audio duration = (buffer length - 44 byte header) / 48000 bytes/sec
  const measuredAudioDuration = Math.max(0.1, (audioBuffer.length - 44) / 48000);

  // Auto-align scene durations & start times to exact speech narration pace & audio length
  alignSceneDurationsWithWhisper(scenes, activeWordTimestamps, measuredAudioDuration);

  // Create temporary directory for rendering artifacts
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `autostudio_${Date.now()}_`));

  try {
    // 1. Write audio WAV file to temp dir
    const audioPath = path.join(tempDir, 'narration.wav');
    fs.writeFileSync(audioPath, audioBuffer);

    // 2. Generate ASS subtitle file if word timestamps exist
    let subtitlePath: string | undefined = undefined;
    if (activeWordTimestamps && activeWordTimestamps.length > 0) {
      const assContent = generateAssSubtitleFile(activeWordTimestamps, subtitle_config, aspect_ratio);
      subtitlePath = path.join(tempDir, 'subtitles.ass');
      fs.writeFileSync(subtitlePath, assContent, 'utf-8');
    }

    // 3. Prepare scene images and concat list file for FFmpeg demuxer
    const concatLines: string[] = [];

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const sceneImgPath = path.join(tempDir, `scene_${scene.scene_number}.png`);

      const customImg = scene.image_data_url || scene.image_url || scene.custom_image;
      if (customImg && customImg.length > 0) {
        if (customImg.startsWith('data:image/')) {
          const cleanImgBase64 = customImg.replace(/^data:image\/\w+;base64,/, '');
          fs.writeFileSync(sceneImgPath, Buffer.from(cleanImgBase64, 'base64'));
        } else if (fs.existsSync(customImg)) {
          fs.copyFileSync(customImg, sceneImgPath);
        } else {
          createPlaceholderDoodleCanvas(
            scene.scene_number,
            scene.visual_description || scene.narration_text,
            sceneImgPath,
            aspect_ratio
          );
        }
      } else {
        // Otherwise compose 2D Doodle Canvas PNG placeholder
        createPlaceholderDoodleCanvas(
          scene.scene_number,
          scene.visual_description || scene.narration_text,
          sceneImgPath,
          aspect_ratio
        );
      }

      const safeImgPath = sceneImgPath.replace(/\\/g, '/');
      const durationSec = scene.duration_seconds > 0 ? scene.duration_seconds : 2.5;

      concatLines.push(`file '${safeImgPath}'`);
      concatLines.push(`duration ${durationSec.toFixed(2)}`);
    }

    // FFmpeg concat demuxer requires repeating the last file entry
    if (scenes.length > 0) {
      const lastImgPath = path.join(tempDir, `scene_${scenes[scenes.length - 1].scene_number}.png`).replace(/\\/g, '/');
      concatLines.push(`file '${lastImgPath}'`);
    }

    const concatListPath = path.join(tempDir, 'concat_list.txt');
    fs.writeFileSync(concatListPath, concatLines.join('\n'), 'utf-8');

    // 4. Output MP4 path
    const outputMp4Path = path.join(tempDir, 'explainer_video.mp4');

    // 5. Execute FFmpeg rendering process
    await executeFfmpegRender({
      concatListPath,
      audioPath,
      subtitlePath,
      outputPath: outputMp4Path,
      aspectRatio: aspect_ratio
    });

    // 6. Read rendered MP4 video buffer
    const videoBuffer = fs.readFileSync(outputMp4Path);
    const videoBase64 = videoBuffer.toString('base64');
    const videoDataUrl = `data:video/mp4;base64,${videoBase64}`;

    // Calculate total video duration
    const totalDuration = scenes.reduce((acc: number, s: any) => acc + (s.duration_seconds || 2.5), 0);

    return {
      success: true,
      video_url: videoDataUrl,
      duration_seconds: totalDuration,
      size_bytes: videoBuffer.length,
      format: 'mp4',
      aligned_scenes: scenes
    } as any;

  } finally {
    // Cleanup temporary directory asynchronously
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup error
    }
  }
}
