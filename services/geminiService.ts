import { GoogleGenAI } from "@google/genai";

export const getHistoricalDateSuggestion = async (query: string): Promise<string | null> => {
  if (!process.env.API_KEY) {
    console.warn("No Gemini API Key found");
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `User query: "${query}". 
      Task: Identify the most relevant date or year for a website archive snapshot based on this query.
      If it's a specific event (e.g. "Apple iPhone launch"), provide the date in YYYYMMDD format.
      If it's a general era (e.g. "MySpace 2006"), provide YYYY or YYYYMM.
      Return ONLY the numeric string (YYYY or YYYYMM or YYYYMMDD). Nothing else.`,
    });

    const text = response.text?.trim();
    // Validate it's a number
    if (text && /^\d+$/.test(text)) {
      return text;
    }
    return null;
  } catch (e) {
    console.error("Gemini API Error", e);
    return null;
  }
};

export const summarizeArchiveContext = async (fileList: any[]): Promise<string> => {
  if (!process.env.API_KEY || fileList.length === 0) return "";

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const sampleFiles = fileList.slice(0, 20).map(f => f.original).join('\n');
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Here is a list of file URLs found in a web archive snapshot:\n${sampleFiles}\n
      Briefly describe what kind of website this looks like and what technology stack might be visible based on the file extensions and paths. Keep it under 50 words.`,
    });

    return response.text || "";
  } catch (e) {
    return "";
  }
};