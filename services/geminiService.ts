import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY || '';

/**
 * Sends the masked image to Gemini to remove the highlighted area.
 * We use the 'gemini-2.5-flash-image' model which is optimized for image tasks.
 */
export const removeWatermark = async (
  base64Image: string,
  promptDescription: string = "Remove the watermark"
): Promise<string> => {
  if (!API_KEY) {
    throw new Error("API Key is missing. Please check your environment variables.");
  }

  const ai = new GoogleGenAI({ apiKey: API_KEY });

  // Clean the base64 string
  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');
  const mimeType = base64Image.match(/^data:image\/(png|jpeg|jpg|webp);base64,/)?.[1] || 'image/png';

  try {
    // We prompt the model to treat the drawn mask (usually a specific color) as the area to inpaint.
    // The prompt is engineered to instruct the model to replace the colored overlay.
    const prompt = `
      This is an image editing task.
      The user has highlighted the watermark or unwanted object in BRIGHT GREEN (#00FF00) overlay.
      
      Task:
      1. Identify the area covered by the bright green mask.
      2. Remove the green mask AND the content underneath it (text, logo, or object).
      3. Fill the removed area seamlessly with the surrounding background texture and details (inpainting).
      4. Ensure the final result looks natural and contains no traces of the watermark or the green mask.
      5. Output ONLY the final cleaned image.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: cleanBase64,
              mimeType: `image/${mimeType}`,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        // No specific responseMimeType needed for image gen model output usually, 
        // but we want to ensure we handle the output correctly.
        // gemini-2.5-flash-image returns text or inlineData.
      }
    });

    // Extract image from response
    // The model might return the image in the candidates
    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
        for (const part of candidates[0].content.parts) {
            if (part.inlineData) {
                return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
            }
        }
    }
    
    throw new Error("No image data returned from Gemini.");

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};
