import { GenRequest, GenResponse } from '../types';
import { GoogleGenAI } from "@google/genai";

/**
 * Generates a nice placeholder image using Canvas
 */
const createMockImage = (width: number, height: number, text: string): string => {
  try {
    const canvas = document.createElement('canvas');
    // Ensure valid dimensions
    canvas.width = Math.max(width, 100);
    canvas.height = Math.max(height, 100);
    
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("No canvas context");

    // Background
    const grd = ctx.createLinearGradient(0, 0, width, height);
    grd.addColorStop(0, "#312e81"); // indigo-900
    grd.addColorStop(1, "#1e1b4b"); // indigo-950
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, width, height);

    // Pattern
    ctx.strokeStyle = "#4338ca"; // indigo-700
    ctx.lineWidth = 2;
    for(let i=0; i<width; i+=40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
    }

    // Text
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#e0e7ff"; // indigo-100
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GENERATION FAILED", width / 2, height / 2 - 25);
    
    ctx.font = "16px sans-serif";
    ctx.fillStyle = "#f87171"; // red-400
    // Split long text
    const words = text.split(' ');
    let line = '';
    let y = height / 2 + 15;
    for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        if (metrics.width > width - 40 && n > 0) {
             ctx.fillText(line, width / 2, y);
             line = words[n] + ' ';
             y += 20;
        } else {
             line = testLine;
        }
    }
    ctx.fillText(line, width / 2, y);

    return canvas.toDataURL('image/png');
  } catch (e) {
    console.warn("Canvas mock failed, using fallback pixel");
    return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  }
};

/**
 * Generates images using Gemini API when local backend is down.
 * Supports multiple images.
 */
const generateWithGemini = async (payload: GenRequest): Promise<GenResponse> => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("No API Key available for Gemini fallback");

    console.log("Local backend failed. Switching to Gemini Cloud generation...");
    
    const ai = new GoogleGenAI({ apiKey });
    
    const aspect = payload.aspect || "1:1";
    const count = payload.count || 1;
    const results = [];

    // Execute sequentially to avoid rate limits on free tier
    for (let i = 0; i < count; i++) {
        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: {
                    parts: [{ text: payload.prompt }]
                },
                config: {
                    imageConfig: {
                        aspectRatio: aspect as any
                    }
                }
            });

            let dataUrl = "";
            let refusalText = "";

            if (response.candidates?.[0]?.content?.parts) {
                for (const part of response.candidates[0].content.parts) {
                    if (part.inlineData) {
                        dataUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                        break;
                    } else if (part.text) {
                        refusalText += part.text;
                    }
                }
            }

            if (!dataUrl) {
                const finishReason = response.candidates?.[0]?.finishReason;
                const errorDetails = refusalText || finishReason || "Unknown Error";
                throw new Error(errorDetails);
            }

            results.push({
                index: i + 1,
                seed: Math.floor(Math.random() * 999999),
                data_url: dataUrl
            });

        } catch (e: any) {
            console.warn(`Gemini generation index ${i + 1} failed:`, e);
            
            // Calculate dimensions for mock image
            let w = 512, h = 512;
            if (payload.aspect === "9:16") { w = 512; h = 912; }
            else if (payload.aspect === "16:9") { w = 1024; h = 576; }
            else if (payload.aspect === "1:1") { w = 768; h = 768; }

            const reason = e.message.length > 30 ? e.message.substring(0, 27) + "..." : e.message;

            results.push({
                index: i + 1,
                seed: 0,
                data_url: createMockImage(w, h, `${reason}`)
            });
        }
    }

    return {
        status: "ok",
        results: results,
        message: "Generated using Gemini Cloud (Local Backend Unavailable)"
    };
}

/**
 * Simulates API response when backend is offline and no API key
 */
const mockGenerate = async (payload: GenRequest): Promise<GenResponse> => {
  console.log("Generating mock response for:", payload);
  await new Promise(resolve => setTimeout(resolve, 800)); // Simulate latency

  const count = payload.count || 1;
  let w = payload.width || 512;
  let h = payload.height || 768;
  
  if (!payload.width && payload.aspect) {
      if (payload.aspect === "16:9") { w = 1024; h = 576; }
      else if (payload.aspect === "1:1") { w = 768; h = 768; }
      else { w = 512; h = 912; }
  }

  const results = Array.from({ length: count }).map((_, i) => ({
    index: i + 1,
    seed: Math.floor(Math.random() * 999999),
    data_url: createMockImage(w, h, "Preview (Backend Offline)")
  }));

  return {
    status: "ok",
    results,
    message: "Mock Mode: Backend unreachable & No API Key"
  };
};

export async function generateImages(payload: GenRequest, backendUrl: string): Promise<GenResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    if (!backendUrl.startsWith("http")) {
       throw new Error("Invalid Backend URL");
    }

    try {
        const response = await fetch(backendUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: controller.signal
        });
        
        if (!response.ok) {
            throw new Error(`Server returned ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        return data;
    } catch (e: any) {
        if (e.name === 'AbortError') {
            throw new Error("Connection timed out (Local server took too long)");
        }
        throw e;
    } finally {
        clearTimeout(timeoutId);
    }

  } catch (error) {
    console.warn("Primary generation failed. Switching to fallback.", error);
    
    // 1. Try Gemini Fallback
    if (process.env.API_KEY) {
        try {
            return await generateWithGemini(payload);
        } catch (geminiError: any) {
            console.error("Gemini fallback failed (Check quota or key). Switching to Mock.", geminiError);
            // Don't throw here; fall through to mockGenerate so the app remains usable
        }
    } else {
        console.warn("No API_KEY found in process.env. Skipping Gemini fallback.");
    }

    // 2. Fallback to Mock (Safety Net)
    return await mockGenerate(payload);
  }
}
