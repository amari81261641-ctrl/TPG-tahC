import { Attachment } from '../types/chat';

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'jsonl',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'java',
  'kt',
  'kts',
  'swift',
  'go',
  'rs',
  'c',
  'cpp',
  'h',
  'hpp',
  'cs',
  'rb',
  'php',
  'html',
  'htm',
  'css',
  'scss',
  'xml',
  'yaml',
  'yml',
  'toml',
  'ini',
  'env',
  'sh',
  'bash',
  'sql',
  'log',
]);

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

export async function processUploadedFile(file: File): Promise<Attachment> {
  const maxBytes = 15 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" exceeds the 15 MB upload limit.`);
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  if (file.type.startsWith('image/')) {
    const dataUrl = await readAsDataURL(file);
    return {
      id,
      name: file.name,
      mimeType: file.type,
      size: file.size,
      kind: 'image',
      data: dataUrl,
      previewUrl: dataUrl,
    };
  }

  if (file.type === 'application/pdf' || ext === 'pdf') {
    const dataUrl = await readAsDataURL(file);
    return {
      id,
      name: file.name,
      mimeType: 'application/pdf',
      size: file.size,
      kind: 'pdf',
      data: dataUrl,
    };
  }

  if (file.type.startsWith('text/') || TEXT_EXTENSIONS.has(ext) || file.type === 'application/json') {
    const text = await readAsText(file);
    const truncated =
      text.length > 120000
        ? `${text.slice(0, 120000)}\n\n[Truncated after 120,000 characters]`
        : text;
    return {
      id,
      name: file.name,
      mimeType: file.type || 'text/plain',
      size: file.size,
      kind: 'text',
      data: truncated,
    };
  }

  throw new Error(
    `Unsupported file format for "${file.name}". Please upload images, PDFs, or text/code/CSV/JSON documents.`
  );
}
