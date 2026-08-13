import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';
import { ComparisonPose, ActiveTopicFocus } from '@/types/comparison';

/**
 * Helper to convert local image paths, data URIs, or fallback SVGs into base64 data URLs for Resvg SVG embedding
 */
export function imageToBase64DataUrl(inputPathOrUrl?: string): string | null {
  if (!inputPathOrUrl || inputPathOrUrl.trim() === '') return null;

  const trimmed = inputPathOrUrl.trim();

  // Already a base64 data URL
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  // Local filesystem path
  if (fs.existsSync(trimmed)) {
    try {
      const fileBuffer = fs.readFileSync(trimmed);
      const ext = path.extname(trimmed).toLowerCase();
      let mimeType = 'image/png';
      if (ext === '.jpg' || ext === '.jpeg') mimeType = 'image/jpeg';
      else if (ext === '.webp') mimeType = 'image/webp';
      else if (ext === '.svg') mimeType = 'image/svg+xml';

      return `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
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
 * Builds 1080x1920 9:16 high-res SVG canvas matching the comparison template layout
 */
export function buildComparisonFrameSvg(options: ComparisonFrameOptions): string {
  const {
    topicA,
    topicB,
    imageAUrl,
    imageBUrl,
    characterPose,
    activeTopic,
    customCharacterPoses = {},
  } = options;

  const width = 1080;
  const height = 1920;

  // Resolve base64 data URIs for images
  const base64ImgA = imageToBase64DataUrl(imageAUrl);
  const base64ImgB = imageToBase64DataUrl(imageBUrl);

  // Resolve character pose image
  const poseInput = customCharacterPoses[characterPose] || getDefaultPosePath(characterPose);
  const base64Character = imageToBase64DataUrl(poseInput);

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
  
  <!-- Slight subtle background top border line -->
  <line x1="0" y1="600" x2="${width}" y2="600" stroke="#f1f5f9" stroke-width="4" />

  <!-- TOP SECTION: Topic A (Left Side) -->
  <g transform="translate(60, 80)" opacity="${opacityA}">
    <!-- Image Box -->
    <rect x="0" y="0" width="440" height="340" rx="20" fill="#f8fafc" stroke="#e2e8f0" stroke-width="4" />
    ${
      base64ImgA
        ? `<image href="${base64ImgA}" x="20" y="20" width="400" height="300" preserveAspectRatio="xMidYMid meet" />`
        : `<text x="220" y="180" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#64748b" text-anchor="middle">Image A</text>`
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
        : `<text x="220" y="180" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#64748b" text-anchor="middle">Image B</text>`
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
 * Render frame SVG to high-res PNG image file
 */
export function generateComparisonFramePng(
  options: ComparisonFrameOptions,
  outputPath: string
): void {
  const svgContent = buildComparisonFrameSvg(options);

  const resvg = new Resvg(svgContent, {
    fitTo: {
      mode: 'width',
      value: 1080,
    },
  });

  const pngBuffer = resvg.render().asPng();
  fs.writeFileSync(outputPath, pngBuffer);
}
