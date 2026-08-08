import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';

export function saveCustomImageFrame(
  imageDataOrUrl: string,
  outputPath: string
): void {
  // If image is base64 data URL (e.g. data:image/png;base64,... or data:image/jpeg;base64,...)
  if (imageDataOrUrl.startsWith('data:image/')) {
    const base64Data = imageDataOrUrl.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(outputPath, buffer);
    return;
  }

  // If local file path exists, copy directly
  if (fs.existsSync(imageDataOrUrl)) {
    fs.copyFileSync(imageDataOrUrl, outputPath);
    return;
  }

  throw new Error(`Unsupported custom image format or path not found: ${imageDataOrUrl.slice(0, 50)}`);
}

export function createPlaceholderDoodleCanvas(
  sceneNumber: number,
  visualDescription: string,
  outputPath: string,
  aspectRatio: '16:9' | '9:16' = '16:9',
  customImage?: string
): void {
  // If custom user image is provided, use it directly
  if (customImage && customImage.trim().length > 0) {
    console.log(`[FrameComposer] Using custom uploaded image for Scene #${sceneNumber}...`);
    saveCustomImageFrame(customImage.trim(), outputPath);
    return;
  }

  const isVertical = aspectRatio === '9:16';
  const width = isVertical ? 1080 : 1920;
  const height = isVertical ? 1920 : 1080;

  // Clean description text for SVG XML rendering
  const safeText = visualDescription
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  // Generate SVG Doodle Background Canvas
  const svgContent = `
<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  <!-- White clean background -->
  <rect width="100%" height="100%" fill="#ffffff" />

  <!-- Light green ground strip at bottom -->
  <rect x="0" y="${height - (isVertical ? 220 : 140)}" width="100%" height="${isVertical ? 220 : 140}" fill="#86efac" />

  <!-- Ground outline stroke -->
  <line x1="0" y1="${height - (isVertical ? 220 : 140)}" x2="${width}" y2="${height - (isVertical ? 220 : 140)}" stroke="#15803d" stroke-width="6" stroke-dasharray="12,8" />

  <!-- 2D Doodle Stickman Illustration Canvas -->
  <g transform="translate(${width / 2}, ${height / 2 - 80})">
    <!-- Stickman Head -->
    <circle cx="0" cy="-100" r="55" fill="#ffffff" stroke="#000000" stroke-width="8" />

    <!-- Stickman Eyes & Smile -->
    <circle cx="-18" cy="-110" r="6" fill="#000000" />
    <circle cx="18" cy="-110" r="6" fill="#000000" />
    <path d="M -20 -85 Q 0 -65 20 -85" fill="none" stroke="#000000" stroke-width="6" stroke-linecap="round" />

    <!-- Stickman Body -->
    <line x1="0" y1="-45" x2="0" y2="80" stroke="#000000" stroke-width="8" stroke-linecap="round" />

    <!-- Stickman Arms -->
    <line x1="0" y1="-10" x2="-80" y2="30" stroke="#000000" stroke-width="8" stroke-linecap="round" />
    <line x1="0" y1="-10" x2="80" y2="-40" stroke="#000000" stroke-width="8" stroke-linecap="round" />

    <!-- Stickman Legs -->
    <line x1="0" y1="80" x2="-50" y2="180" stroke="#000000" stroke-width="8" stroke-linecap="round" />
    <line x1="0" y1="80" x2="50" y2="180" stroke="#000000" stroke-width="8" stroke-linecap="round" />
  </g>

  <!-- Scene Banner Badge -->
  <rect x="40" y="40" width="220" height="60" rx="16" fill="#4f46e5" />
  <text x="150" y="78" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="#ffffff" text-anchor="middle">Scene #${sceneNumber}</text>

  <!-- Scene Visual Action Description Text Overlay -->
  <rect x="${width / 2 - 450}" y="${height - (isVertical ? 360 : 240)}" width="900" height="90" rx="16" fill="#0f172a" opacity="0.9" />
  <text x="${width / 2}" y="${height - (isVertical ? 305 : 185)}" font-family="Arial, sans-serif" font-size="22" font-weight="600" fill="#f8fafc" text-anchor="middle">
    ${safeText.length > 70 ? safeText.slice(0, 70) + '...' : safeText}
  </text>
</svg>
`;

  // Rasterize SVG string to high-res PNG image using @resvg/resvg-js
  const resvg = new Resvg(svgContent, {
    fitTo: {
      mode: 'width',
      value: width
    }
  });

  const pngBuffer = resvg.render().asPng();

  // If output path is specified with .png extension, write PNG buffer directly
  const finalPngPath = outputPath.endsWith('.svg') ? outputPath.replace(/\.svg$/, '.png') : outputPath;
  fs.writeFileSync(finalPngPath, pngBuffer);
}
