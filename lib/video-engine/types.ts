export interface SceneRenderAsset {
  scene_number: number;
  narration_text: string;
  visual_description: string;
  duration_seconds: number;
  image_data_url?: string;
  image_url?: string;
  custom_image?: string;
}

export interface WordTimestampItem {
  word: string;
  start: number;
  end: number;
  start_seconds?: number;
  end_seconds?: number;
}

export interface SubtitleStyleConfig {
  font_name?: string;
  font_size?: number;
  primary_color?: string;
  highlight_color?: string;
  outline_color?: string;
  outline_width?: number;
  alignment?: number;
}

export interface VideoRenderConfig {
  project_id?: string;
  title?: string;
  scenes: SceneRenderAsset[];
  audio_base64?: string;
  audio_url?: string;
  aspect_ratio?: '16:9' | '9:16';
  subtitle_config?: SubtitleStyleConfig;
  word_timestamps?: WordTimestampItem[];
}

export interface VideoRenderResult {
  success: boolean;
  video_url: string;
  size_bytes: number;
  duration_seconds: number;
  format?: string;
}

export type RenderVideoOptions = VideoRenderConfig;
export type RenderVideoResult = VideoRenderResult;
