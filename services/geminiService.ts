import { GoogleGenAI, Chat, Schema, Type } from "@google/genai";
import { StoryCharacter, StoryScene, StyleMode } from "../types";

const getGeminiClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        console.warn("API_KEY is missing in process.env");
        return null;
    }
    return new GoogleGenAI({ apiKey });
}

const cleanJson = (text: string): string => {
    if (!text) return "{}";
    // Remove markdown code blocks
    let cleaned = text.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "");
    return cleaned.trim();
};

/* --- FALLBACK LOGIC (Rule-Based) --- */
// This runs if the AI API fails, ensuring the app continues to work.

const fallbackRuleBasedAnalysis = (text: string): { characters: StoryCharacter[], scenes: StoryScene[] } => {
    console.log("Switching to Rule-Based Analysis (Fallback)");

    // 1. Naive Character Extraction (looking for proper nouns or generic placeholder)
    // In a real app without LLM, we just create a placeholder so user can edit.
    const characters: StoryCharacter[] = [
        {
            id: `c_${Date.now()}_1`,
            name: "Main Character",
            description: "A detailed portrait of the protagonist, cinematic lighting, highly detailed face"
        }
    ];

    // 2. Scene Splitting (Split by periods/newlines)
    // Filter out short empty strings
    const rawSentences = text.split(/[.\n]+/).map(s => s.trim()).filter(s => s.length > 20);
    
    // Take up to 6 scenes
    const scenes: StoryScene[] = rawSentences.slice(0, 6).map((sentence, idx) => ({
        id: idx + 1,
        narrative: sentence,
        base_prompt: sentence, // Use the sentence itself as the base prompt
        full_prompt: "",
        images: []
    }));

    // Ensure at least one scene exists
    if (scenes.length === 0) {
        scenes.push({
            id: 1,
            narrative: text || "A mysterious scene",
            base_prompt: text || "A cinematic shot of a mysterious scene",
            full_prompt: "",
            images: []
        });
    }

    return { characters, scenes };
};


/* --- IMAGE PROMPT ENHANCEMENT --- */

export const enhancePromptWithGemini = async (currentPrompt: string): Promise<string> => {
    const client = getGeminiClient();
    // If no client, just return original prompt immediately
    if (!client) return currentPrompt;

    try {
        const response = await client.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: {
                parts: [{ text: `Rewrite this image prompt to be better for Stable Diffusion. Keep it under 40 words. Input: "${currentPrompt}"` }]
            }
        });
        return response.text?.trim() || currentPrompt;
    } catch (error) {
        console.warn("Gemini enhancement failed, using original prompt.", error);
        return currentPrompt;
    }
}

/* --- STORY ENGINE (CHAT) --- */

const SYSTEM_INSTRUCTION = `
You are a creative director. Your goal is to help users visualize stories.
Always reply with valid JSON.
Schema:
{
  "message": "Response",
  "characters": [{ "name": "Name", "role": "Role", "appearance_hint": "Description" }],
  "scenes": [{ "scene_no": 1, "description": "Desc", "characters": ["Name"] }],
  "image_prompts": ["Prompt"]
}
`;

export class StoryEngine {
    private ai: GoogleGenAI | null = null;
    private chat: Chat | null = null;

    constructor() {
        const apiKey = process.env.API_KEY;
        if (apiKey) {
            this.ai = new GoogleGenAI({ apiKey });
        }
    }

    isConfigured(): boolean {
        return !!this.ai;
    }

    async startSession(): Promise<string> {
        if (!this.ai) {
             return JSON.stringify({ 
                 message: "API Key missing. Running in offline mode. I cannot analyze text intelligently, but I can help you format basic JSON if you paste it.", 
                 error: "Offline Mode" 
             });
        }

        try {
            this.chat = this.ai.chats.create({
                model: 'gemini-2.5-flash',
                config: {
                    systemInstruction: SYSTEM_INSTRUCTION,
                    responseMimeType: 'application/json'
                }
            });

            const response = await this.chat.sendMessage({ 
                message: "Initialize session." 
            });
            
            return cleanJson(response.text || "{}");
        } catch (error: any) {
            console.error("Failed to start story session:", error);
            return JSON.stringify({ message: "Failed to connect to AI.", error: error.message });
        }
    }

    async sendMessage(text: string): Promise<string> {
        if (!this.chat) return JSON.stringify({ message: "Session not active.", error: "No Session" });
        try {
            const response = await this.chat.sendMessage({ message: text });
            return cleanJson(response.text || "{}");
        } catch (error: any) {
             return JSON.stringify({ message: "Error processing request.", error: error.message });
        }
    }
}

/* --- STORY TO EMAGE WORKFLOW --- */

export const analyzeStoryForWorkflow = async (storyText: string, style: StyleMode): Promise<{ characters: StoryCharacter[], scenes: StoryScene[] }> => {
    const client = getGeminiClient();

    // IMMEDIATE FALLBACK: If no API key, use rule-based analysis
    if (!client) {
        console.warn("No API Key found. Using rule-based fallback.");
        return fallbackRuleBasedAnalysis(storyText);
    }

    const systemInstruction = `You are an expert visual storyteller.
    Analyze the story. Extract characters and scenes.
    Style: ${style.toUpperCase()}.
    Output strictly valid JSON.
    `;

    const userPrompt = `
    STORY: "${storyText}"
    
    1. EXTRACT CHARACTERS:
       - Name
       - Description: "[Age/Gender], [Body/Skin], [Hair], [Clothing], [Accessories]" (Visual prompt format)
    
    2. SPLIT SCENES (3-6 scenes):
       - Narrative (Story part)
       - Base Prompt (Visual action/setting only)
    `;

    // Strategy 1: Structured Output
    try {
        const schema: Schema = {
            type: Type.OBJECT,
            properties: {
                characters: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            id: { type: Type.STRING, nullable: true },
                            name: { type: Type.STRING },
                            description: { type: Type.STRING }
                        },
                        required: ["name", "description"]
                    }
                },
                scenes: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            id: { type: Type.INTEGER, nullable: true },
                            narrative: { type: Type.STRING },
                            base_prompt: { type: Type.STRING }
                        },
                        required: ["narrative", "base_prompt"]
                    }
                }
            },
            required: ["characters", "scenes"]
        };

        const response = await client.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: userPrompt }] },
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: 'application/json',
                responseSchema: schema,
                temperature: 0.1
            }
        });

        if (!response.text) throw new Error("Empty structured response");
        return parseResponse(response.text);

    } catch (err: any) {
        console.warn("Structured analysis failed, trying standard JSON mode...", err);
        
        // Strategy 2: JSON Mode (Standard)
        try {
            const response = await client.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [{ text: userPrompt + "\n\nReturn JSON with keys 'characters' and 'scenes'." }] },
                config: {
                    systemInstruction: systemInstruction,
                    responseMimeType: 'application/json',
                    temperature: 0.3
                }
            });

            if (!response.text) throw new Error("Empty fallback response");
            return parseResponse(response.text);
            
        } catch (fallbackErr: any) {
            console.error("All AI analysis attempts failed. Switching to Rule-Based Fallback.", fallbackErr);
            // Strategy 3: Rule-Based Fallback (The Safety Net)
            return fallbackRuleBasedAnalysis(storyText);
        }
    }
};

const parseResponse = (jsonText: string): { characters: StoryCharacter[], scenes: StoryScene[] } => {
    try {
        const data = JSON.parse(cleanJson(jsonText));
        
        const characters = (data.characters || []).map((c: any) => ({
            id: c.id || `c_${Math.random().toString(36).substr(2, 9)}`,
            name: c.name || "Unknown",
            description: c.description || "A character"
        }));

        const scenes = (data.scenes || []).map((s: any, idx: number) => ({
            id: s.id || (idx + 1),
            narrative: s.narrative || "",
            base_prompt: s.base_prompt || "",
            full_prompt: "",
            images: []
        }));

        if (characters.length === 0 && scenes.length === 0) {
            throw new Error("No content found in response");
        }

        return { characters, scenes };
    } catch (e) {
        throw new Error("Failed to parse AI response JSON");
    }
};
