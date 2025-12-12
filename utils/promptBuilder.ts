import { AspectRatio, StyleMode } from '../types';

/**
 * Builds the Master Prompt based on the specific template logic provided.
 */
export function buildMasterPrompt(
  userPrompt: string,
  styleMode: StyleMode,
  aspect: AspectRatio,
  lensHint: string = "",
  lightingHint: string = ""
): string {
  const styleBlock = styleMode === "realistic"
    ? "Ultra-realistic, photorealistic rendering, cinematic lighting, natural textures, filmic color grade"
    : "A highly detailed, vibrant 8K digital painting depicting a mythological Indian character in an epic folktale setting. Ultra-clean lines, luminous glowing skin, expressive eyes, sharp facial structure, perfect anatomy, elegant posture. Rich Indian traditional clothing with intricate embroidery, golden jewelry, gemstones, bangles, nose ring, and delicate ornaments rendered in extreme micro-detail. Flowing silky fabric with soft highlights, dynamic motion. Divine aura with warm ambient light, soft godly rim-light, radiant halo. Cinematic colour palette: deep reds, royal blues, emerald greens, bright gold, peach skin tones. Painterly brilliance blended with modern high-definition rendering, smooth gradients, crisp edges. Background: ancient temples, stone pillars, waterfalls, floating petals, misty atmospheric depth. Mood: epic, serene, divine, majestic";

  const aspectHint = aspect === "9:16" ? "vertical 9:16" : aspect === "16:9" ? "wide 16:9" : "square 1:1";

  // Defaults if hints are empty
  const actualLensHint = lensHint || (aspect === '9:16' ? '50mm portrait lens' : '35mm mid-shot');
  const actualLighting = lightingHint || 'golden hour rim light, dramatic cinematic shadows';

  const parts = [
    userPrompt.trim(),
    `Mode: ${styleBlock}`,
    `Composition: thumbnail-friendly composition, strong focal point, clear subject separation, readable silhouettes`,
    `Aspect hint: ${aspectHint}`,
    `Camera & lens hint: ${actualLensHint}`,
    `Lighting: ${actualLighting}`,
    `Color & mood: vibrant, saturated colors, high contrast`,
    `Detail: ultra-detailed, microtexture, high fidelity, sharp eyes`,
    `Rendering: 4K-ready, clean upscaling`,
    `Action / anatomy instruction: prioritize correct anatomy, natural hands, realistic poses`
  ];

  return parts.join('. ');
}

export const DEFAULT_NEGATIVE_PROMPT = "lowres, blurry, dull colors, flat lighting, bad anatomy, deformed hands, extra fingers, wrong proportions, harsh shadows, distorted face, messy details, noisy background, text, watermark, artifacts";
