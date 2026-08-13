import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';
import { ComparisonPose, ActiveTopicFocus } from '@/types/comparison';

// In-memory cache to avoid re-fetching the same remote image multiple times
const imageCacheMap = new Map<string, string>();

/**
 * Async Helper with 5-second AbortSignal timeout and in-memory caching to prevent rendering hangs
 */
export async function imageToBase64DataUrl(inputPathOrUrl?: string): Promise<string | null> {
  if (!inputPathOrUrl || inputPathOrUrl.trim() === '') return null;

  const trimmed = inputPathOrUrl.trim();

  // 1. Already a base64 data URL
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  // 2. Check in-memory cache
  if (imageCacheMap.has(trimmed)) {
    return imageCacheMap.get(trimmed)!;
  }

  // 3. Remote HTTP / HTTPS web URL with 5-second strict timeout
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      console.log(`[Comparison Composer] Fetching remote HTTP image: ${trimmed.slice(0, 60)}...`);

      // 5-second fetch timeout
      const res = await fetch(trimmed, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const contentType = res.headers.get('content-type') || 'image/png';
        const buffer = await res.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        const mime = contentType.split(';')[0];
        const dataUri = `data:${mime};base64,${base64}`;

        imageCacheMap.set(trimmed, dataUri);
        return dataUri;
      } else {
        console.warn(`[Comparison Composer] HTTP status ${res.status} for ${trimmed.slice(0, 50)}`);
      }
    } catch (err: any) {
      console.warn(`[Comparison Composer] Timeout or error fetching remote image (${err?.name || err?.message}): ${trimmed.slice(0, 50)}`);
    }
  }

  // 4. Local filesystem path
  if (fs.existsSync(trimmed)) {
    try {
      const fileBuffer = fs.readFileSync(trimmed);
      const ext = path.extname(trimmed).toLowerCase();
      let mimeType = 'image/png';
      if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
      else if (ext === '.webp') mimeType = 'image/webp';
      else if (ext === '.svg') mimeType = 'image/svg+xml';

      const dataUri = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
      imageCacheMap.set(trimmed, dataUri);
      return dataUri;
    } catch (err) {
      console.warn(`[Comparison Composer] Error reading local image file ${trimmed}:`, err);
    }
  }

  return null;
}

export interface ComparisonFrameOptions {
  sceneNumber: number;
  topicA: string;
  topicB: string;
  imageAUrl?: string;
  imageBUrl?: string;
  sceneImageUrl?: string;
  characterPose: ComparisonPose;
  activeTopic: ActiveTopicFocus;
  customCharacterPoses?: Partial<Record<ComparisonPose, string>>;
}

export function getDefaultPosePath(pose: ComparisonPose): string {
  const publicPath = path.join(process.cwd(), 'public', 'templates', 'character', `${pose}.svg`);
  if (fs.existsSync(publicPath)) return publicPath;
  return path.join(process.cwd(), 'public', 'templates', 'character', 'explain_left.svg');
}

/**
 * Builds 1080x1920 9:16 high-res SVG canvas with dynamic scene image support
 */
export async function buildComparisonFrameSvg(options: ComparisonFrameOptions): Promise<string> {
  const {
    topicA,
    topicB,
    imageAUrl,
    imageBUrl,
    sceneImageUrl,
    characterPose,
    activeTopic,
    customCharacterPoses = {},
  } = options;

  const width = 1080;
  const height = 1920;

  // Dynamic Scene Image logic: if sceneImageUrl exists, use it for the active focus topic!
  const finalImageA = activeTopic === 'A' && sceneImageUrl ? sceneImageUrl : imageAUrl;
  const finalImageB = activeTopic === 'B' && sceneImageUrl ? sceneImageUrl : imageBUrl;

  // Resolve base64 data URIs for images asynchronously
  const [base64ImgA, base64ImgB] = await Promise.all([
    imageToBase64DataUrl(finalImageA),
    imageToBase64DataUrl(finalImageB),
  ]);

  // Resolve character pose image
  const poseInput = customCharacterPoses[characterPose] || getDefaultPosePath(characterPose);
  const base64Character = await imageToBase64DataUrl(poseInput);

  // Visibility logic
  const isAVisible = activeTopic === 'A' || activeTopic === 'BOTH';
  const isBVisible = activeTopic === 'B' || activeTopic === 'BOTH';

  const opacityA = isAVisible ? '1.0' : '0.25';
  const opacityB = isBVisible ? '1.0' : '0.25';

  const safeTopicA = (topicA || 'Topic A').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeTopicB = (topicB || 'Topic B').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <!-- Solid clean white background -->
  <rect width="100%" height="100%" fill="#ffffff" />
  
  <!-- Subtle background line -->
  <line x1="0" y1="600" x2="${width}" y2="600" stroke="#f1f5f9" stroke-width="4" />

  <!-- TOP SECTION: Topic A (Left Side) -->
  <g transform="translate(60, 80)" opacity="${opacityA}">
    <!-- Image Box -->
    <rect x="0" y="0" width="440" height="340" rx="20" fill="#f8fafc" stroke="#e2e8f0" stroke-width="4" />
    ${
      base64ImgA
        ? `<image href="${base64ImgA}" x="20" y="20" width="400" height="300" preserveAspectRatio="xMidYMid meet" />`
        : `<text x="220" y="180" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#64748b" text-anchor="middle">${safeTopicA}</text>`
    }
    <!-- Label Title -->
    <text x="220" y="410" font-family="Arial, sans-serif" font-size="34" font-weight="900" fill="#0f172a" text-anchor="middle">${safeTopicA}</text>
  </g>

  <!-- TOP SECTION: Topic B (Right Side) -->
  <g transform="translate(580, 80)" opacity="${opacityB}">
    <!-- Image Box -->
    <rect x="0" y="0" width="440" height="340" rx="20" fill="#f8fafc" stroke="#e2e8f0" stroke-width="4" />
    ${
      base64ImgB
        ? `<image href="${base64ImgB}" x="20" y="20" width="400" height="300" preserveAspectRatio="xMidYMid meet" />`
        : `<text x="220" y="180" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#64748b" text-anchor="middle">${safeTopicB}</text>`
    }
    <!-- Label Title -->
    <text x="220" y="410" font-family="Arial, sans-serif" font-size="34" font-weight="900" fill="#0f172a" text-anchor="middle">${safeTopicB}</text>
  </g>

  <!-- MIDDLE SECTION: Reserved Subtitle Zone (Y: 550 to 1050) -->
  <!-- Subtitles are overlaid by ASS/FFmpeg engine in this exact region -->

  <!-- BOTTOM SECTION: Character Pose Image (Y: 1080 to 1880) -->
  <g transform="translate(240, 1080)">
    ${
      base64Character
        ? `<image href="${base64Character}" x="0" y="0" width="600" height="780" preserveAspectRatio="xMidYMid meet" />`
        : `<!-- Fallback vector stickman -->
           <circle cx="300" cy="200" r="100" fill="#ffffff" stroke="#000000" stroke-width="12" />
           <line x1="300" y1="300" x2="300" y2="550" stroke="#000000" stroke-width="12" />
           <line x1="300" y1="380" x2="150" y2="280" stroke="#000000" stroke-width="12" stroke-linecap="round" />
           <line x1="300" y1="380" x2="450" y2="280" stroke="#000000" stroke-width="12" stroke-linecap="round" />
           <line x1="300" y1="550" x2="200" y2="720" stroke="#000000" stroke-width="12" stroke-linecap="round" />
           <line x1="300" y1="550" x2="400" y2="720" stroke="#000000" stroke-width="12" stroke-linecap="round" />
          `
    }
  </g>
</svg>
`;
}

/**
 * Render frame SVG to high-res PNG image file (Async)
 */
export async function generateComparisonFramePng(
  options: ComparisonFrameOptions,
  outputPath: string
): Promise<void> {
  const svgContent = await buildComparisonFrameSvg(options);

  const resvg = new Resvg(svgContent, {
    fitTo: {
      mode: 'width',
      value: 1080,
    },
  });

  const pngBuffer = resvg.render().asPng();
  fs.writeFileSync(outputPath, pngBuffer);
}
