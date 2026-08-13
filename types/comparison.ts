export type ComparisonPose =
  | 'point_left'
  | 'point_right'
  | 'questioning'
  | 'explain_left'
  | 'explain_right';

export type ActiveTopicFocus = 'A' | 'B' | 'BOTH';

export interface StockImageSearchResult {
  id: string;
  title: string;
  thumbnailUrl: string;
  fullUrl: string;
  provider: 'pixabay' | 'unsplash' | 'pexels' | 'fallback';
  author?: string;
}

export interface ComparisonScene {
  scene_number: number;
  duration_estimated: number;
  narration_text: string;
  character_pose: ComparisonPose;
  active_topic: ActiveTopicFocus;
  scene_title?: string;
  scene_image_query?: string;
  ai_image_prompt?: string;
  scene_image_url?: string; // Active image URL for this specific scene
  candidate_images?: StockImageSearchResult[]; // List of candidates for user to choose/discard
}

export interface ComparisonScriptResult {
  title: string;
  topic_a: string;
  topic_b: string;
  full_narration: string;
  scenes: ComparisonScene[];
}

export interface ComparisonProjectConfig {
  project_id?: string;
  title?: string;
  topic_a: string;
  topic_b: string;
  image_a_url?: string;
  image_b_url?: string;
  scenes: ComparisonScene[];
  audio_base64?: string;
  word_timestamps?: any[];
  character_poses?: Partial<Record<ComparisonPose, string>>;
}
