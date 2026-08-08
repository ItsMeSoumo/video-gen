import { WordTimestampItem, SubtitleStyleConfig } from './types';

export function formatAssTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const centiseconds = Math.floor((seconds % 1) * 100);

  const hStr = String(hours);
  const mStr = String(minutes).padStart(2, '0');
  const sStr = String(secs).padStart(2, '0');
  const csStr = String(centiseconds).padStart(2, '0');

  return `${hStr}:${mStr}:${sStr}.${csStr}`;
}

export function getWordTimeSec(w: any, field: 'start' | 'end'): number {
  if (!w) return 0;
  if (field === 'start') {
    if (typeof w.start_seconds === 'number') return w.start_seconds;
    if (typeof w.start_ms === 'number') return w.start_ms / 1000;
    if (typeof w.start === 'number') return w.start > 1000 ? w.start / 1000 : w.start;
  } else {
    if (typeof w.end_seconds === 'number') return w.end_seconds;
    if (typeof w.end_ms === 'number') return w.end_ms / 1000;
    if (typeof w.end === 'number') return w.end > 1000 ? w.end / 1000 : w.end;
  }
  return 0;
}

export function generateAssSubtitleFile(
  wordTimestamps: WordTimestampItem[],
  styleConfig: SubtitleStyleConfig = {},
  aspectRatio: '16:9' | '9:16' = '16:9'
): string {
  const fontName = styleConfig.font_name || 'Arial';
  const fontSize = styleConfig.font_size || (aspectRatio === '9:16' ? 32 : 24);

  const primaryColor = '&H00FFFFFF';
  const highlightColor = styleConfig.highlight_color || '&H0000FF00';
  const outlineColor = '&H00000000';

  const resX = aspectRatio === '9:16' ? 1080 : 1920;
  const resY = aspectRatio === '9:16' ? 1920 : 1080;

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${resX}
PlayResY: ${resY}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${fontSize},${primaryColor},${primaryColor},${outlineColor},&H80000000,-1,0,0,0,100,100,0,0,1,3,1,2,10,10,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  if (!wordTimestamps || wordTimestamps.length === 0) {
    return header;
  }

  const WORDS_PER_BLOCK = 4;
  const blocks: WordTimestampItem[][] = [];
  for (let i = 0; i < wordTimestamps.length; i += WORDS_PER_BLOCK) {
    blocks.push(wordTimestamps.slice(i, i + WORDS_PER_BLOCK));
  }

  const events: string[] = [];

  for (const block of blocks) {
    if (block.length === 0) continue;

    for (let idx = 0; idx < block.length; idx++) {
      const activeWord = block[idx];
      const wordStart = getWordTimeSec(activeWord, 'start');
      const wordEnd = getWordTimeSec(activeWord, 'end');

      if (wordEnd <= wordStart) continue;

      const formattedText = block.map((w, wIdx) => {
        const cleanWord = w.word.trim();
        if (wIdx === idx) {
          return `{\\c${highlightColor}\\b1}${cleanWord}{\\r}`;
        }
        return `{\\c${primaryColor}}${cleanWord}`;
      }).join(' ');

      const startTimeStr = formatAssTime(wordStart);
      const endTimeStr = formatAssTime(wordEnd);

      events.push(`Dialogue: 0,${startTimeStr},${endTimeStr},Default,,0,0,0,,${formattedText}`);
    }
  }

  return header + events.join('\n');
}
