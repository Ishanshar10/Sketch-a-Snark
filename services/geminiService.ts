import { GoogleGenAI, Type } from "@google/genai";
import { JudgePersona, RoundResult } from "../types";

// Initialize Gemini AI
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateChallenge = async (): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: "Generate a short, weird, funny, and visual noun phrase for a drawing game. Examples: 'A banana wearing a tuxedo', 'An angry toaster', 'A cloud eating a mountain', 'A fat cat sitting on a tiny chair'. Just return the phrase, no quotes, no extra text.",
      config: {
        temperature: 0.9, // Lowered slightly for more coherence
        maxOutputTokens: 30,
      }
    });
    const text = response.text?.trim();
    if (!text || text.length < 3) return "A mysterious floating cube";
    return text;
  } catch (error) {
    console.error("Error generating challenge:", error);
    return "A happy cat"; // Fallback
  }
};

export const judgeDrawing = async (
  base64Image: string, 
  challenge: string, 
  persona: JudgePersona
): Promise<RoundResult> => {
  // Strip the prefix if present (data:image/png;base64,)
  const base64Data = base64Image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { 
            inlineData: { 
              mimeType: 'image/png', 
              data: base64Data 
            } 
          },
          { 
            text: `
              You are playing the role of ${persona.name}, a ${persona.role}. 
              Your personality is: ${persona.description}.
              
              The user was asked to draw: "${challenge}".
              
              Look at the attached drawing.
              1. Rate it from 0 to 100 based on how well it matches the prompt AND how good it looks, strictly adhering to your persona's standards.
              2. Write a short critique (max 2 sentences) in your character's voice.
              
              Return the response as JSON with keys: "score" (number) and "critique" (string).
            ` 
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            critique: { type: Type.STRING }
          },
          required: ["score", "critique"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    const result = JSON.parse(text);
    return {
      score: result.score,
      critique: result.critique
    };

  } catch (error) {
    console.error("Error judging drawing:", error);
    return {
      score: 0,
      critique: "I'm speechless. (System Error)"
    };
  }
};

export const remasterDrawing = async (challenge: string): Promise<string | null> => {
  try {
    // We use a specific style prompt to prevent generic "city/landscape" hallucinations
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: `A cute 3D render of ${challenge}. High quality, bright colors, isometric view, simple plain background, clay material. Single object focus.` }
        ]
      },
      config: {
        // No explicit aspect ratio needed, defaults are fine
      }
    });

    // Extract image
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Error remastering:", error);
    return null;
  }
};