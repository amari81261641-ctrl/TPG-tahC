import { AppSettings, Message } from '../types/chat';

export interface StreamChatParams {
  messages: Message[];
  settings: AppSettings;
  gptName?: string;
  gptInstruction?: string;
  signal: AbortSignal;
  onChunk: (chunkText: string) => void;
}

export async function streamChatResponse({
  messages,
  settings,
  gptName,
  gptInstruction,
  signal,
  onChunk,
}: StreamChatParams): Promise<void> {
  const payload = {
    messages: messages.map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments?.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        kind: a.kind,
        data: a.data,
      })),
    })),
    thinkingDepth: settings.thinkingDepth,
    gptName,
    gptInstruction,
    customInstructions: settings.customInstructions,
  };

  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let errorMsg = `Request failed (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) errorMsg = errJson.error;
    } catch {
      // ignore parse error
    }
    throw new Error(errorMsg);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const event of events) {
      const lines = event.split('\n');
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const jsonStr = line.slice(6).trim();
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr) as {
            text?: string;
            done?: boolean;
            error?: string;
          };
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.text) {
            onChunk(parsed.text);
          }
        } catch (err) {
          if (err instanceof SyntaxError) continue;
          throw err;
        }
      }
    }
  }
}

export async function generateConversationTitle(
  prompt: string,
  answer: string
): Promise<string> {
  try {
    const res = await fetch('/api/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, answer }),
    });
    if (!res.ok) return prompt.slice(0, 40) || 'New chat';
    const data = (await res.json()) as { title?: string };
    return data.title || prompt.slice(0, 40) || 'New chat';
  } catch {
    return prompt.slice(0, 40) || 'New chat';
  }
}
