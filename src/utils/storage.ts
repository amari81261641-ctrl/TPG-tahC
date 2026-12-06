import { AppSettings, Conversation } from '../types/chat';

const CONVERSATIONS_KEY = 'chatgpt_conversations_v1';
const SETTINGS_KEY = 'chatgpt_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  thinkingDepth: 'balanced',
  customInstructions: {
    enabled: false,
    aboutUser: '',
    responseStyle: '',
  },
  speech: {
    autoSpeak: false,
    rate: 1.0,
    voiceURI: '',
  },
};

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((c) => !c.isTemporary);
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    const persistent = conversations.filter((c) => !c.isTemporary);
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(persistent));
  } catch (err) {
    console.warn('Could not persist conversations to localStorage:', err);
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: parsed.theme || DEFAULT_SETTINGS.theme,
      thinkingDepth: parsed.thinkingDepth || DEFAULT_SETTINGS.thinkingDepth,
      customInstructions: {
        ...DEFAULT_SETTINGS.customInstructions,
        ...(parsed.customInstructions || {}),
      },
      speech: {
        ...DEFAULT_SETTINGS.speech,
        ...(parsed.speech || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not save settings:', err);
  }
}

export function clearAllSavedConversations(): void {
  try {
    localStorage.removeItem(CONVERSATIONS_KEY);
  } catch {
    // ignore
  }
}
