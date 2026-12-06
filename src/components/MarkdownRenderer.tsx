import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Check from 'lucide-react/dist/esm/icons/check.js';
import Copy from 'lucide-react/dist/esm/icons/copy.js';

type PluggablePlugin = NonNullable<
  React.ComponentProps<typeof ReactMarkdown>['remarkPlugins']
>[number];

interface MathPlugins {
  remarkMath: PluggablePlugin;
  rehypeKatex: PluggablePlugin;
}

let cachedMathPlugins: MathPlugins | null = null;
let mathPluginsPromise: Promise<MathPlugins> | null = null;

function loadMathPlugins(): Promise<MathPlugins> {
  if (cachedMathPlugins) {
    return Promise.resolve(cachedMathPlugins);
  }
  if (!mathPluginsPromise) {
    mathPluginsPromise = Promise.all([
      import('remark-math'),
      import('rehype-katex'),
      import('katex/dist/katex.min.css'),
    ]).then(([remarkMathMod, rehypeKatexMod]) => {
      cachedMathPlugins = {
        remarkMath: remarkMathMod.default as PluggablePlugin,
        rehypeKatex: rehypeKatexMod.default as PluggablePlugin,
      };
      return cachedMathPlugins;
    });
  }
  return mathPluginsPromise;
}

function containsMathSyntax(text: string): boolean {
  return /\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)/.test(text);
}

interface CodeBlockProps {
  language?: string;
  code: string;
}

function CodeBlock({ language, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-3.5 rounded-xl overflow-hidden border border-neutral-200 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#0D0D0D]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-100/90 dark:bg-[#1A1A1A] border-b border-neutral-200 dark:border-white/10">
        <span className="text-xs font-mono font-medium text-neutral-600 dark:text-neutral-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white transition-colors px-2 py-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-neutral-900 dark:text-neutral-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

export const MarkdownRenderer = React.memo(function MarkdownRenderer({
  content,
  isStreaming = false,
}: MarkdownRendererProps) {
  const hasMath = useMemo(() => containsMathSyntax(content), [content]);
  const [mathPlugins, setMathPlugins] = useState<MathPlugins | null>(
    () => cachedMathPlugins
  );

  useEffect(() => {
    if (!hasMath || mathPlugins) return;
    let active = true;
    void loadMathPlugins().then((plugins) => {
      if (active) setMathPlugins(plugins);
    });
    return () => {
      active = false;
    };
  }, [hasMath, mathPlugins]);

  const remarkPlugins = useMemo(
    () =>
      hasMath && mathPlugins
        ? [remarkGfm, mathPlugins.remarkMath]
        : [remarkGfm],
    [hasMath, mathPlugins]
  );

  const rehypePlugins = useMemo(
    () => (hasMath && mathPlugins ? [mathPlugins.rehypeKatex] : []),
    [hasMath, mathPlugins]
  );

  return (
    <div className="markdown-body text-[#0D0D0D] dark:text-[#ECECEC]">
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...props }) {
            const match = /language-([^\s]+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || text.includes('\n');

            if (isBlock) {
              return <CodeBlock language={match?.[1]} code={text} />;
            }

            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-900 dark:text-white underline decoration-neutral-400 dark:decoration-neutral-500 hover:decoration-current"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
      {isStreaming && (
        <span
          className="inline-block w-2 h-4 ml-1 align-middle rounded-sm bg-neutral-800 dark:bg-neutral-200 animate-pulse"
          aria-hidden="true"
        />
      )}
    </div>
  );
});

export default MarkdownRenderer;
