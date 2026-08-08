export interface ImagePrompt {
  scene_id: number;
  positive_prompt: string;
  negative_prompt: string;
  art_style: string;
  aspect_ratio: string;
}

export interface Scene {
  scene_number: number;
  duration_estimated: number;
  timestamp_tag?: string; // e.g. "[00:00]"
  hook?: string;
  narration_text: string;
  visual_description: string;
  image_prompt: ImagePrompt;
}

export interface WordTimestamp {
  word: string;
  start_ms: number;
  end_ms: number;
}

export interface ProjectPackage {
  id: string;
  topic: string;
  style: string;
  title: string;
  full_narration: string;
  scenes: Scene[];
  word_timestamps: WordTimestamp[];
  audio_base64?: string | null;
  status: "PENDING" | "SCRIPT_READY" | "COMPLETED" | "ERROR";
  createdAt?: string;
}

export interface VideoGenerationInput {
  topic: string;
  style?: string;
  target_duration_seconds?: number;
  aspect_ratio?: string;
  voice?: string;
  scene_count?: number;
}
