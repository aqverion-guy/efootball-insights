import { GoogleGenAI } from '@google/genai';
import type { OcrExtractedMatch } from '../types/league.ts';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export async function extractMatchFromScreenshot(
  imageDataUrl: string,
  knownPlayers: string[],
): Promise<OcrExtractedMatch> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(imageDataUrl);
  if (!match) {
    throw new Error('Invalid image format. Please upload a PNG, JPEG, or WebP screenshot.');
  }

  const mimeType = match[1];
  const base64Data = match[2];

  const today = new Date().toISOString().slice(0, 10);

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You extract structured eFootball / PES match scoreboard data from uploaded screenshots. Match player usernames or team labels carefully to the known league roster when similar. Return strict JSON matching the schema.',
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: base64Data,
      },
      {
        type: 'text',
        text: `Analyze this football/eFootball match screenshot and extract:
- player1Name (home/left player or team name)
- player2Name (away/right player or team name)
- player1Score (integer)
- player2Score (integer)
- matchDate (YYYY-MM-DD if visible, otherwise "${today}")
- confidence ("high", "medium", or "low")
- goals array (list visible goal scorers, side "player1" or "player2", assistName if visible, minute integer if visible)
- rawSummary (short 1-sentence summary of what was read from the screenshot)

Known league player usernames for matching: ${knownPlayers.join(', ')}.`,
      },
    ],
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          player1Name: { type: 'string' },
          player2Name: { type: 'string' },
          player1Score: { type: 'integer' },
          player2Score: { type: 'integer' },
          matchDate: { type: 'string' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          goals: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                side: { type: 'string', enum: ['player1', 'player2'] },
                scorerName: { type: 'string' },
                assistName: { type: 'string' },
                minute: { type: 'integer' },
              },
              required: ['side', 'scorerName'],
            },
          },
          rawSummary: { type: 'string' },
        },
        required: [
          'player1Name',
          'player2Name',
          'player1Score',
          'player2Score',
          'matchDate',
          'confidence',
          'goals',
          'rawSummary',
        ],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Could not extract match details from the screenshot.');
  }

  return JSON.parse(text) as OcrExtractedMatch;
}
