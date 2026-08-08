import fs from 'fs';
import path from 'path';
import os from 'os';

export interface SyncedDownloadedImage {
  filename: string;
  filepath: string;
  base64Url: string;
  createdAt: number;
}

// Get user default downloads directory
export function getDefaultDownloadsDir(): string {
  const homeDir = os.homedir();
  const downloadsPath = path.join(homeDir, 'Downloads');
  return fs.existsSync(downloadsPath) ? downloadsPath : homeDir;
}

// Scan for newly created images in Downloads folder since a specific timestamp
export function scanNewDownloadedImages(
  sinceTimestamp: number,
  downloadsDir = getDefaultDownloadsDir()
): SyncedDownloadedImage[] {
  try {
    if (!fs.existsSync(downloadsDir)) return [];

    const files = fs.readdirSync(downloadsDir);
    const validExtensions = ['.png', '.jpg', '.jpeg', '.webp'];

    const newImages: SyncedDownloadedImage[] = [];

    files.forEach((file) => {
      const ext = path.extname(file).toLowerCase();
      if (!validExtensions.includes(ext)) return;

      const fullPath = path.join(downloadsDir, file);
      try {
        const stats = fs.statSync(fullPath);
        // Only include files created or modified after sinceTimestamp
        if (stats.mtimeMs >= sinceTimestamp || stats.birthtimeMs >= sinceTimestamp) {
          const fileBuffer = fs.readFileSync(fullPath);
          const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          const base64Url = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;

          newImages.push({
            filename: file,
            filepath: fullPath,
            base64Url,
            createdAt: stats.mtimeMs,
          });
        }
      } catch (err) {
        // Ignore locked or temporary files
      }
    });

    // Sort chronologically
    return newImages.sort((a, b) => a.createdAt - b.createdAt);
  } catch (err) {
    console.error('Folder Watcher error:', err);
    return [];
  }
}
