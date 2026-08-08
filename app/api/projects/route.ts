import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const dbProjects = await prisma.project.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const projects = dbProjects.map((p: any) => ({
      id: p.id,
      topic: p.topic,
      style: p.style,
      title: p.title,
      full_narration: p.fullNarration,
      scenes: JSON.parse(p.scenesJson || '[]'),
      word_timestamps: JSON.parse(p.timestampsJson || '[]'),
      audio_base64: p.audioBase64,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
    }));

    return NextResponse.json({ projects });
  } catch (error) {
    console.error("GET /api/projects Error:", error);
    return NextResponse.json({ projects: [], error: String(error) }, { status: 200 });
  }
}
