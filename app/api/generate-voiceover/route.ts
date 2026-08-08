import { NextResponse } from 'next/server';

function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16): Buffer {
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  // RIFF chunk descriptor
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);

  // FMT sub-chunk
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20);  // AudioFormat (1 for PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE((sampleRate * numChannels * bitsPerSample) / 8, 28);
  header.writeUInt16LE((numChannels * bitsPerSample) / 8, 32);
  header.writeUInt16LE(bitsPerSample, 34);

  // DATA sub-chunk
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

export async function POST(request: Request) {
  console.log('\n🎙️ [API /api/generate-voiceover] Request received...');
  try {
    const body = await request.json();
    const text = body.text || body.script || body.full_narration || '';
    const voice = body.voice || 'Puck';
    const model = body.model || 'gemini-3.1-flash-tts-preview';

    if (!text || typeof text !== 'string' || text.trim() === '') {
      console.error('❌ [API /api/generate-voiceover 400]: Narration text is empty or missing');
      return NextResponse.json({ error: 'Narration text is required for voiceover generation' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('❌ [API /api/generate-voiceover 500]: GEMINI_API_KEY is not set in .env!');
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured in .env' }, { status: 500 });
    }

    console.log(`[API /api/generate-voiceover] Synthesizing "${text.substring(0, 40)}..." using Voice="${voice}"`);

    // Strictly use Gemini 3.1 Flash TTS models as requested
    const ttsModelsToTry = [
      model,
      'gemini-3.1-flash-tts-preview',
      'gemini-3.1-flash-tts'
    ];

    const uniqueModels = Array.from(new Set(ttsModelsToTry.filter(Boolean)));
    let rawBase64Audio: string | null = null;
    let lastError = '';
    let isRateLimited = false;

    for (const targetModel of uniqueModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;
        
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: text.trim() }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voice }
                }
              }
            }
          })
        });

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          lastError = errJson?.error?.message || `HTTP ${response.status}`;

          if (response.status === 429 || lastError.toLowerCase().includes('quota') || lastError.toLowerCase().includes('rate limit')) {
            isRateLimited = true;
          }

          console.warn(`⚠️ [API /api/generate-voiceover] Model ${targetModel} returned status ${response.status}: ${lastError}`);
          continue;
        }

        const resData = await response.json();
        const inlineData = resData?.candidates?.[0]?.content?.parts?.[0]?.inlineData;

        if (inlineData && inlineData.data) {
          rawBase64Audio = inlineData.data;
          console.log(`✅ [API /api/generate-voiceover] Successfully synthesized voiceover with model: ${targetModel}`);
          break;
        }
      } catch (err: any) {
        lastError = String(err?.message || err);
        console.warn(`⚠️ [API /api/generate-voiceover] Model ${targetModel} fetch error: ${lastError}`);
      }
    }

    if (!rawBase64Audio) {
      console.error(`\n❌ [API /api/generate-voiceover ERROR]: All TTS models failed! Last Error: ${lastError}\n`);

      if (isRateLimited) {
        return NextResponse.json(
          {
            error: 'Gemini API Rate Limit reached. Please wait a few seconds.',
            details: lastError,
            isRateLimit: true
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { error: 'Gemini TTS Voiceover generation failed', details: lastError },
        { status: 500 }
      );
    }

    // Convert raw PCM buffer to playable WAV format
    const pcmBuffer = Buffer.from(rawBase64Audio, 'base64');
    const wavBuffer = pcmToWav(pcmBuffer, 24000, 1, 16);
    const wavBase64 = wavBuffer.toString('base64');
    const audioDataUrl = `data:audio/wav;base64,${wavBase64}`;

    return NextResponse.json({
      success: true,
      audio_url: audioDataUrl,
      audio_base64: audioDataUrl,
      voice,
      mime_type: 'audio/wav',
      size_bytes: wavBuffer.length
    });

  } catch (error: any) {
    console.error('\n❌ [API /api/generate-voiceover 500 CRITICAL EXCEPTION]:', error?.stack || error);
    return NextResponse.json({ error: "Voiceover generation failed", details: String(error?.message || error) }, { status: 500 });
  }
}
