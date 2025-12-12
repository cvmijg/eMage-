export type AspectRatio = "9:16" | "16:9" | "1:1";
export type StyleMode = "realistic" | "mythic";

export interface GenerationSettings {
  aspect: AspectRatio;
  styleMode: StyleMode;
  steps: number;
  guidance: number;
  count: number;
  seed: number | null;
  backendUrl: string;
}

export interface GenRequest {
  prompt: string;
  negative_prompt?: string;
  aspect?: string;
  count?: number;
  seed?: number | null;
  steps?: number;
  guidance?: number;
  width?: number;
  height?: number;
  model_id?: string;
}

export interface GeneratedImage {
  index: number;
  seed: number;
  data_url: string;
}

export interface GenResponse {
  status: string;
  results: GeneratedImage[];
  message?: string;
}

/* --- Story & Chat Types --- */

export type StoryLength = 'short' | 'medium' | 'long';
export type StoryTone = 'neutral' | 'whimsical' | 'dark' | 'mythic' | 'sci-fi' | 'romantic';

export interface StorySettings {
  length: StoryLength;
  tone: StoryTone;
}

export interface ChatMessage {
    role: 'user' | 'model';
    text: string;
    timestamp: number;
}

/* --- Story to eMage Workflow Types --- */

export interface StoryCharacter {
  id: string;
  name: string;
  description: string; // 1-line English visual description
  previewImage?: string; // Data URL
  loading?: boolean;
}

export interface StoryScene {
  id: number; // 1, 2, 3...
  narrative: string; // The part of the story this scene covers
  base_prompt: string; // The action specific to the scene
  full_prompt: string; // The composed prompt (Action + Chars + Style)
  images: GeneratedImage[];
  loading?: boolean;
}

export interface StoryWorkflowState {
  stage: 'input' | 'characters' | 'scenes';
  rawStory: string;
  styleMode: StyleMode;
  characters: StoryCharacter[];
  scenes: StoryScene[];
}