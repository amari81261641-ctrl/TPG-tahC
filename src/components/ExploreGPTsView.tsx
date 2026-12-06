import { useMemo, useState } from 'react';
import ArrowRight from 'lucide-react/dist/esm/icons/arrow-right.js';
import Calculator from 'lucide-react/dist/esm/icons/calculator.js';
import Code2 from 'lucide-react/dist/esm/icons/code-xml.js';
import Compass from 'lucide-react/dist/esm/icons/compass.js';
import Feather from 'lucide-react/dist/esm/icons/feather.js';
import FileSearch from 'lucide-react/dist/esm/icons/file-search.js';
import Search from 'lucide-react/dist/esm/icons/search.js';
import Sparkles from 'lucide-react/dist/esm/icons/sparkles.js';
import { EXPLORE_GPTS } from '../data/gpts';
import { GPTPersona } from '../types/chat';

interface ExploreGPTsViewProps {
  onStartGPTChat: (gpt: GPTPersona) => void;
  onBackToChat: () => void;
}

const CATEGORIES = ['All', 'Coding', 'Education', 'Writing', 'Analysis', 'Productivity'] as const;

function renderGPTIcon(iconName: GPTPersona['iconName']) {
  switch (iconName) {
    case 'code':
      return <Code2 className="w-5 h-5" />;
    case 'calculator':
      return <Calculator className="w-5 h-5" />;
    case 'feather':
      return <Feather className="w-5 h-5" />;
    case 'file-search':
      return <FileSearch className="w-5 h-5" />;
    case 'compass':
      return <Compass className="w-5 h-5" />;
    case 'sparkles':
    default:
      return <Sparkles className="w-5 h-5" />;
  }
}

export function ExploreGPTsView({ onStartGPTChat, onBackToChat }: ExploreGPTsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXPLORE_GPTS.filter((gpt) => {
      const matchesCat = selectedCategory === 'All' || gpt.category === selectedCategory;
      const matchesQuery =
        !q ||
        gpt.name.toLowerCase().includes(q) ||
        gpt.tagline.toLowerCase().includes(q) ||
        gpt.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [selectedCategory, query]);

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-black/8 dark:border-white/8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0D0D0D] dark:text-white">
              Explore GPTs
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 max-w-xl">
              Specialized versions of ChatGPT tailored for coding, mathematics, writing, and document analysis.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="self-start sm:self-auto px-4 py-2 min-h-[42px] rounded-xl text-xs font-medium border border-black/12 dark:border-white/15 text-[#0D0D0D] dark:text-white hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Back to standard chat
          </button>
        </div>

        {/* Search & Category Tabs */}
        <div className="mt-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search GPTs..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F4F4F4] dark:bg-[#2A2A2A] border border-black/8 dark:border-white/10 text-sm text-[#0D0D0D] dark:text-white placeholder:text-neutral-500 focus:outline-none focus:border-black/25 dark:focus:border-white/25"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D]'
                      : 'bg-[#F4F4F4] dark:bg-[#2A2A2A] text-neutral-700 dark:text-neutral-300 hover:bg-black/8 dark:hover:bg-white/12'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* GPT Cards Grid */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              No GPTs match &ldquo;{query}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedCategory('All');
              }}
              className="mt-3 px-4 py-2 min-h-[40px] rounded-xl text-xs font-medium bg-[#F4F4F4] dark:bg-[#2A2A2A] text-[#0D0D0D] dark:text-white hover:opacity-85 cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
            {filtered.map((gpt) => (
              <button
                key={gpt.id}
                type="button"
                onClick={() => onStartGPTChat(gpt)}
                className="group text-left flex flex-col justify-between p-5 rounded-2xl bg-[#F9F9F9] dark:bg-[#2A2A2A]/70 border border-black/8 dark:border-white/10 hover:border-black/20 dark:hover:border-white/25 transition-colors cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#171717] border border-black/8 dark:border-white/10 flex items-center justify-center text-[#0D0D0D] dark:text-white shrink-0">
                      {renderGPTIcon(gpt.iconName)}
                    </div>
                    <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-[#0D0D0D] dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                  </div>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-4">
                    {gpt.category}
                  </p>
                  <h2 className="font-display text-base font-semibold text-[#0D0D0D] dark:text-white mt-0.5">
                    {gpt.name}
                  </h2>
                  <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300 mt-1">
                    {gpt.tagline}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed mt-2.5">
                    {gpt.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-black/6 dark:border-white/8 text-xs font-medium text-[#0D0D0D] dark:text-white">
                  Start conversation
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
