import React, { useEffect, useRef, useState } from 'react';
import ArrowUp from 'lucide-react/dist/esm/icons/arrow-up.js';
import FileText from 'lucide-react/dist/esm/icons/file-text.js';
import Mic from 'lucide-react/dist/esm/icons/mic.js';
import MicOff from 'lucide-react/dist/esm/icons/mic-off.js';
import Plus from 'lucide-react/dist/esm/icons/plus.js';
import Square from 'lucide-react/dist/esm/icons/square.js';
import X from 'lucide-react/dist/esm/icons/x.js';
import { Attachment } from '../types/chat';
import { formatFileSize, processUploadedFile } from '../utils/files';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface ComposerProps {
  onSend: (text: string, attachments: Attachment[], usedVoice: boolean) => void;
  onStopStreaming: () => void;
  isStreaming: boolean;
  placeholder?: string;
  externalFiles?: File[];
  onClearExternalFiles?: () => void;
}

export function Composer({
  onSend,
  onStopStreaming,
  isStreaming,
  placeholder = 'Message ChatGPT',
  externalFiles,
  onClearExternalFiles,
}: ComposerProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [usedVoiceInDraft, setUsedVoiceInDraft] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseInputBeforeVoiceRef = useRef<string>('');

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // Handle dropped files from parent chat container
  useEffect(() => {
    if (!externalFiles || externalFiles.length === 0) return;
    void handleFiles(externalFiles);
    onClearExternalFiles?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalFiles]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const processed: Attachment[] = [];
    for (const file of files) {
      try {
        const att = await processUploadedFile(file);
        processed.push(att);
      } catch (err) {
        setUploadError((err as Error).message);
      }
    }
    if (processed.length > 0) {
      setAttachments((prev) => [...prev, ...processed].slice(0, 6));
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome on Android or desktop.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';

      baseInputBeforeVoiceRef.current = input.trim();

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const prefix = baseInputBeforeVoiceRef.current;
        const combined = prefix ? `${prefix} ${transcript.trimStart()}` : transcript.trimStart();
        setInput(combined);
        setUsedVoiceInDraft(true);
      };

      recognition.onerror = (event: { error: string }) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone access was denied. Enable microphone permissions to use voice input.');
        } else if (event.error !== 'aborted') {
          setVoiceError(`Voice recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setVoiceError('Could not start microphone.');
    }
  };

  const handleSubmit = () => {
    if (isStreaming) return;
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    onSend(trimmed, attachments, usedVoiceInDraft);
    setInput('');
    setAttachments([]);
    setUploadError(null);
    setVoiceError(null);
    setUsedVoiceInDraft(false);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].kind === 'file') {
        const file = items[i].getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      void handleFiles(pastedFiles);
    }
  };

  const canSend = (input.trim().length > 0 || attachments.length > 0) && !isStreaming;

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-4 pb-3 sm:pb-4 pt-1">
      {(uploadError || voiceError) && (
        <div className="mb-2 px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{uploadError || voiceError}</span>
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              setVoiceError(null);
            }}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-md cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-[26px] bg-[#F4F4F4] dark:bg-[#2F2F2F] border border-black/8 dark:border-white/10 transition-colors focus-within:border-black/20 dark:focus-within:border-white/25">
        {/* Attachment Preview Row */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3 pb-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative group flex items-center gap-2 rounded-2xl bg-white dark:bg-[#212121] border border-black/8 dark:border-white/10 overflow-hidden"
              >
                {att.kind === 'image' && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 object-cover"
                  />
                ) : (
                  <div className="flex items-center gap-2 px-3 py-2 pr-8">
                    <FileText className="w-4 h-4 text-neutral-600 dark:text-neutral-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate max-w-[130px] text-[#0D0D0D] dark:text-white">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <div className="px-4 pt-3 pb-1">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (!isListening) setUsedVoiceInDraft(false);
            }}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={isListening ? 'Listening... speak now' : placeholder}
            rows={1}
            className="w-full max-h-[200px] bg-transparent resize-none text-[15px] leading-relaxed text-[#0D0D0D] dark:text-[#ECECEC] placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none"
          />
        </div>

        {/* Bottom Controls Bar */}
        <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.md,.markdown,.csv,.tsv,.json,.js,.jsx,.ts,.tsx,.py,.java,.kt,.swift,.go,.rs,.c,.cpp,.html,.css,.xml,.yaml,.yml,.sql,.log"
              onChange={(e) => {
                if (e.target.files) {
                  void handleFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-black/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Attach image or file"
              title="Attach image or document"
            >
              <Plus className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`inline-flex items-center gap-1.5 px-3 h-11 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-black/6 dark:hover:bg-white/10'
              }`}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              title={isListening ? 'Stop listening' : 'Voice input'}
            >
              {isListening ? (
                <>
                  <MicOff className="w-[18px] h-[18px]" />
                  <span>Listening</span>
                </>
              ) : (
                <Mic className="w-[18px] h-[18px]" />
              )}
            </button>
          </div>

          <div className="flex items-center">
            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] hover:opacity-90 transition-opacity cursor-pointer"
                aria-label="Stop generating"
                title="Stop generating"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSend}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] disabled:opacity-25 hover:opacity-90 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                aria-label="Send message"
                title="Send message"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-center text-neutral-500 dark:text-neutral-400 mt-2">
        ChatGPT can make mistakes. Check important info.
      </p>
    </div>
  );
}
