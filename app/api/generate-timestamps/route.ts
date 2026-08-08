import { NextResponse } from 'next/server';

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(2);
  const padMins = String(mins).padStart(2, '0');
  const padSecs = String(secs).padStart(5, '0'); // e.g. "00.26"
  return `[${padMins}:${padSecs}]`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { audio_base64 } = body;

    if (!audio_base64 || typeof audio_base64 !== 'string') {
      return NextResponse.json({ error: 'audio_base64 string is required' }, { status: 400 });
    }

    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
      return NextResponse.json({ error: 'GROQ_API_KEY is not configured in .env' }, { status: 500 });
    }

    // Clean base64 string
    const cleanBase64 = audio_base64.replace(/^data:audio\/\w+;base64,/, '');
    const audioBuffer = Buffer.from(cleanBase64, 'base64');

    // Prepare multipart/form-data for Groq Whisper API
    const formData = new FormData();
    const blob = new Blob([audioBuffer], { type: 'audio/wav' });
    formData.append('file', blob, 'audio.wav');
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('response_format', 'verbose_json');
    formData.append('timestamp_granularities[]', 'word');

    const groqEndpoint = 'https://api.groq.com/openai/v1/audio/transcriptions';

    const response = await fetch(groqEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: 'Groq Whisper transcription failed', details: errText },
        { status: response.status }
      );
    }

    const groqData = await response.json();
    const words = groqData.words || [];
    const segments = groqData.segments || [];

    // Format text output with word timestamps
    // Example format:
    // [00:00.26 - 00:00.46] Hello
    // [00:00.46 - 00:01.12] World!
    const formattedLines = words.map((w: any) => {
      const startTag = formatTimestamp(w.start || 0);
      const endTag = formatTimestamp(w.end || 0);
      const wordText = w.word || '';
      return `${startTag} - ${endTag} ${wordText.trim()}`;
    });

    const formattedText = formattedLines.join('\n');

    return NextResponse.json({
      success: true,
      model: 'whisper-large-v3-turbo',
      text_formatted: formattedText,
      words: words.map((w: any) => ({
        word: w.word,
        start_seconds: w.start,
        end_seconds: w.end,
        start_ms: Math.round(w.start * 1000),
        end_ms: Math.round(w.end * 1000),
      })),
      segments
    });

  } catch (error) {
    console.error("API /api/generate-timestamps Error:", error);
    return NextResponse.json({ error: "Timestamp generation failed", details: String(error) }, { status: 500 });
  }
}
