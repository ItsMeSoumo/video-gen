import { NextRequest, NextResponse } from 'next/server';
import { scanNewDownloadedImages, getDefaultDownloadsDir } from '@/lib/folder-watcher';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const since = parseInt(searchParams.get('since') || '0', 10);
    const customDir = searchParams.get('dir') || undefined;

    const images = scanNewDownloadedImages(since, customDir);
    return NextResponse.json({
      success: true,
      count: images.length,
      downloadsDir: customDir || getDefaultDownloadsDir(),
      images,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
