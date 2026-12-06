export type ThemeMode = 'light' | 'dark' | 'system';

export type ThinkingDepth = 'fast' | 'balanced' | 'deep';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'text';
  data: string; // Data URL for image/pdf, plain text for text files
  previewUrl?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  error?: string;
  isEdited?: boolean;
}

export interface GPTPersona {
  id: string;
  name: string;
  tagline: string;
  category: 'Coding' | 'Writing' | 'Education' | 'Analysis' | 'Productivity';
  description: string;
  instruction: string;
  starterPrompts: string[];
  iconName: 'code' | 'calculator' | 'feather' | 'file-search' | 'compass' | 'sparkles';
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  isTemporary?: boolean;
  gptId?: string;
  gptName?: string;
  gptInstruction?: string;
}

export interface CustomInstructions {
  enabled: boolean;
  aboutUser: string;
  responseStyle: string;
}

export interface SpeechSettings {
  autoSpeak: boolean;
  rate: number;
  voiceURI: string;
}

export interface AppSettings {
  theme: ThemeMode;
  thinkingDepth: ThinkingDepth;
  customInstructions: CustomInstructions;
  speech: SpeechSettings;
}
