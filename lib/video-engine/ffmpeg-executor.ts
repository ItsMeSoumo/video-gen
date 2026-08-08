import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import fs from 'fs';
import path from 'path';

function resolveFfmpegBinaryPath(): string {
  // 1. Try process.cwd() node_modules path (Fixes Next.js Turbopack \ROOT\ mapping)
  const isWin = process.platform === 'win32';
  const binaryName = isWin ? 'ffmpeg.exe' : 'ffmpeg';
  const localPath = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', binaryName);

  if (fs.existsSync(localPath)) {
    console.log('[FFmpeg Executor] Resolved binary via process.cwd():', localPath);
    return localPath;
  }

  // 2. Try ffmpeg-static string export
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
    console.log('[FFmpeg Executor] Resolved binary via ffmpegStatic export:', ffmpegStatic);
    return ffmpegStatic;
  }

  // 3. System fallback
  console.log('[FFmpeg Executor] Fallback to system ffmpeg');
  return 'ffmpeg';
}

const ffmpegBinaryPath = resolveFfmpegBinaryPath();
ffmpeg.setFfmpegPath(ffmpegBinaryPath);

export interface FfmpegRenderConfig {
  concatListPath: string; // Path to txt file listing scene images and durations
  audioPath: string;      // Path to Gemini TTS WAV audio file
  subtitlePath?: string;  // Path to ASS subtitle file
  outputPath: string;     // Output MP4 file path
  aspectRatio: '16:9' | '9:16';
}

export function executeFfmpegRender(config: FfmpegRenderConfig): Promise<string> {
  return new Promise((resolve, reject) => {
    const { concatListPath, audioPath, subtitlePath, outputPath, aspectRatio } = config;

    const isVertical = aspectRatio === '9:16';

    const command = ffmpeg();

    // 1. Input image sequence via concat demuxer
    command.input(concatListPath).inputOptions(['-f concat', '-safe 0']);

    // 2. Input audio track (Gemini TTS WAV)
    command.input(audioPath);

    // 3. Build video filtergraph (Scaling + Optional Subtitles)
    const videoFilters: string[] = [
      `scale=${isVertical ? 1080 : 1920}:${isVertical ? 1920 : 1080}:force_original_aspect_ratio=decrease`,
      `pad=${isVertical ? 1080 : 1920}:${isVertical ? 1920 : 1080}:(ow-iw)/2:(oh-ih)/2:white`,
      'format=yuv420p'
    ];

    // If ASS subtitles file is provided, add subtitle overlay filter
    if (subtitlePath && fs.existsSync(subtitlePath)) {
      // Escape backslashes for FFmpeg filter argument
      const escapedSubPath = subtitlePath.replace(/\\/g, '/').replace(/:/g, '\\:');
      videoFilters.push(`ass='${escapedSubPath}'`);
    }

    command
      .videoCodec('libx264')
      .audioCodec('aac')
      .outputOptions([
        '-preset fast',
        '-crf 22',
        '-pix_fmt yuv420p',
        `-vf ${videoFilters.join(',')}`,
        '-shortest'
      ])
      .output(outputPath)
      .on('start', (commandLine) => {
        console.log('[FFmpeg Engine] Spawned Command:', commandLine);
      })
      .on('end', () => {
        console.log('[FFmpeg Engine] Render Complete:', outputPath);
        resolve(outputPath);
      })
      .on('error', (err, stdout, stderr) => {
        console.error('[FFmpeg Engine] Execution Error:', err.message);
        console.error('[FFmpeg Engine] Stderr Output:', stderr);
        reject(new Error(`FFmpeg Render Error: ${err.message}`));
      });

    command.run();
  });
}
