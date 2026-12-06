import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Content, Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface IncomingAttachment {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'text';
  data: string; // base64 for image/pdf, raw text for text files
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

interface ChatStreamRequest {
  messages: IncomingMessage[];
  thinkingDepth?: 'fast' | 'balanced' | 'deep';
  gptInstruction?: string;
  gptName?: string;
  customInstructions?: {
    enabled?: boolean;
    aboutUser?: string;
    responseStyle?: string;
  };
}

const BASE_CHATGPT_SYSTEM_INSTRUCTION = `You are ChatGPT, a helpful, intelligent, and conversational AI assistant.

Core personality & behavior:
- Be friendly, clear, thoughtful, and genuinely helpful.
- Adapt naturally to the user's tone, expertise level, and writing style.
- Understand follow-up questions seamlessly using the full conversation history.
- When explaining difficult or technical topics, break them down clearly with intuition, analogies, and structured headings or bullet points where helpful.
- When solving math or science problems, show clear step-by-step reasoning and format mathematical expressions using LaTeX ($...$ for inline math, $$...$$ for display equations).
- When writing code, provide clean, idiomatic, production-quality code inside fenced Markdown code blocks with the language specified (e.g. \`\`\`typescript).
- When analyzing uploaded images or documents, inspect every relevant detail carefully and cite specific observations accurately.
- Never fabricate facts or claim to have performed actions you cannot perform; if something is uncertain or ambiguous, state so clearly.`;

function buildSystemInstruction(body: ChatStreamRequest): string {
  const sections: string[] = [BASE_CHATGPT_SYSTEM_INSTRUCTION];

  if (body.gptName && body.gptInstruction) {
    sections.push(
      `\nSpecialized Assistant Mode ("${body.gptName}"):\n${body.gptInstruction}`
    );
  }

  if (body.customInstructions?.enabled) {
    const about = body.customInstructions.aboutUser?.trim();
    const style = body.customInstructions.responseStyle?.trim();
    if (about || style) {
      sections.push('\nUser Custom Instructions:');
      if (about) {
        sections.push(`What to know about the user:\n${about}`);
      }
      if (style) {
        sections.push(`How the user wants responses formatted and delivered:\n${style}`);
      }
    }
  }

  return sections.join('\n');
}

function mapThinkingLevel(depth?: 'fast' | 'balanced' | 'deep'): ThinkingLevel {
  switch (depth) {
    case 'fast':
      return ThinkingLevel.LOW;
    case 'deep':
      return ThinkingLevel.XHIGH;
    case 'balanced':
    default:
      return ThinkingLevel.HIGH;
  }
}

function buildContents(messages: IncomingMessage[]): Content[] {
  return messages
    .filter((m) => m.content.trim().length > 0 || (m.attachments && m.attachments.length > 0))
    .map((msg) => {
      const parts: Part[] = [];

      if (msg.attachments && msg.attachments.length > 0) {
        for (const att of msg.attachments) {
          if (att.kind === 'image' || att.kind === 'pdf') {
            const base64Data = att.data.includes(',')
              ? att.data.split(',')[1]
              : att.data;
            parts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: base64Data,
              },
            });
          } else if (att.kind === 'text') {
            parts.push({
              text: `[Attached document: ${att.name}]\n\`\`\`\n${att.data}\n\`\`\``,
            });
          }
        }
      }

      if (msg.content.trim().length > 0) {
        parts.push({ text: msg.content });
      } else if (parts.length > 0 && msg.role === 'user') {
        parts.push({ text: 'Please analyze the attached file(s).' });
      }

      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  const rawMessage = errObj?.message || 'An unexpected error occurred while generating a response.';
  const status = errObj?.status || errObj?.code || 500;

  if (rawMessage.includes('API_KEY_INVALID') || status === 400 && rawMessage.toLowerCase().includes('api key')) {
    return {
      status: 400,
      message: 'Your Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      message: 'Permission denied by Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: typeof status === 'number' && status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '30mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    const body = req.body as ChatStreamRequest;

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getAIClient();
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
      return;
    }

    const abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    try {
      const contents = buildContents(body.messages);
      const systemInstruction = buildSystemInstruction(body);
      const thinkingLevel = mapThinkingLevel(body.thinkingDepth);

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel,
          },
          abortSignal: abortController.signal,
        },
      });

      for await (const chunk of stream) {
        if (abortController.signal.aborted) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      if (!abortController.signal.aborted && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) res.end();
        return;
      }
      const formatted = formatGeminiError(error);
      console.error('Gemini stream error:', error);
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: formatted.message, status: formatted.status })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/title', async (req: Request, res: Response) => {
    const { prompt, answer } = req.body as { prompt?: string; answer?: string };
    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    try {
      const ai = getAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate a concise, natural 3 to 5 word title summarizing this conversation. Return ONLY the plain title with no quotes, punctuation at the end, or prefixes.\n\nUser: ${prompt.slice(0, 500)}\nAssistant: ${(answer || '').slice(0, 500)}`,
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const title = (response.text || '')
        .replace(/^["'\s]+|["'\s.]+$/g, '')
        .slice(0, 60);

      res.json({ title: title || prompt.slice(0, 40) });
    } catch (error) {
      console.error('Title generation error:', error);
      res.json({ title: prompt.trim().slice(0, 40) || 'New chat' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChatGPT server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
