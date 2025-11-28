import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceName } from "../types";

const createClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY environment variable is not set");
  }
  return new GoogleGenAI({ apiKey });
};

export const generateSpeech = async (text: string, voice: VoiceName): Promise<string> => {
  const ai = createClient();
  
  // Using the specific TTS preview model
  const model = "gemini-2.5-flash-preview-tts";

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    });

    const candidate = response.candidates?.[0];
    const audioPart = candidate?.content?.parts?.[0];

    if (!audioPart || !audioPart.inlineData || !audioPart.inlineData.data) {
      throw new Error("No audio data returned from the model.");
    }

    return audioPart.inlineData.data;
  } catch (error) {
    console.error("Error generating speech:", error);
    throw error;
  }
};