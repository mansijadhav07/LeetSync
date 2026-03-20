import fetch from 'node-fetch';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import OpenAI from 'openai';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface ExplainPayload {
  title: string;
  code: string;
  tags: string[];
  difficulty: string;
}

export interface ExplanationResponse {
  approach: string;
  complexity: {
    time: string;
    space: string;
  };
  keyLearning: string;
}

export type AiProvider = 'openai' | 'gemini';

const DEFAULT_RESPONSE: ExplanationResponse = {
  approach: 'Enable AI explanations to auto-generate an approach summary.',
  complexity: { time: 'O(?)', space: 'O(?)' },
  keyLearning: 'Add a note about the main insight from solving this problem.',
};

const buildPrompt = (payload: ExplainPayload): ChatCompletionMessageParam[] => {
  const tagLine = payload.tags.length ? payload.tags.join(', ') : 'Unspecified';
  return [
    {
      role: 'system',
      content:
        'You are an assistant that explains coding interview solutions succinctly for README files. Always respond in JSON.',
    },
    {
      role: 'user',
      content: JSON.stringify({
        title: payload.title,
        difficulty: payload.difficulty,
        tags: tagLine,
        code: payload.code.slice(0, 5000),
      }),
    },
  ];
};

const buildPromptText = (payload: ExplainPayload): string => {
  const tagLine = payload.tags.length ? payload.tags.join(', ') : 'Unspecified';
  return [
    'You are an assistant that explains coding interview solutions succinctly for README files.',
    'Always respond in JSON with the shape { approach, complexity: { time, space }, keyLearning }.',
    'Here is the submission payload as JSON:',
    JSON.stringify({
      title: payload.title,
      difficulty: payload.difficulty,
      tags: tagLine,
      code: payload.code.slice(0, 5000),
    }),
  ].join('\n');
};

const explainWithOpenAI = async (payload: ExplainPayload): Promise<ExplanationResponse | null> => {
  if (!env.openAiApiKey) {
    return null;
  }

  const client = new OpenAI({ apiKey: env.openAiApiKey });
  const messages = buildPrompt(payload);
  const response = await client.chat.completions.create({
    model: 'gpt-3.5-turbo',
    temperature: 0.3,
    messages,
    response_format: { type: 'json_object' },
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error('AI response missing content');
  }

  return JSON.parse(content) as ExplanationResponse;
};

const explainWithGemini = async (payload: ExplainPayload): Promise<ExplanationResponse | null> => {
  if (!env.geminiApiKey) {
    return null;
  }

  const prompt = buildPromptText(payload);
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${env.geminiApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          response_mime_type: 'application/json',
        },
      }),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${text}`);
  }

  const json = (await res.json()) as any;
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini response missing content');
  }

  return JSON.parse(text) as ExplanationResponse;
};

export const explainSolution = async (
  payload: ExplainPayload,
  provider: AiProvider = 'openai',
): Promise<ExplanationResponse> => {
  try {
    if (provider === 'gemini') {
      const geminiResponse = await explainWithGemini(payload);
      if (geminiResponse) {
        return geminiResponse;
      }
      logger.warn('Gemini selected but API key missing or response null, falling back to OpenAI');
    }

    const openAiResponse = await explainWithOpenAI(payload);
    if (openAiResponse) {
      return openAiResponse;
    }
  } catch (error) {
    logger.error('AI explanation generation failed', error);
  }

  return DEFAULT_RESPONSE;
};
