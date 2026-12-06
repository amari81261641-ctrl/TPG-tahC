interface ChatLogoProps {
  size?: number;
  className?: string;
  framed?: boolean;
}

export const OFFICIAL_LOGO_PATH =
  '/assets/aistudio/b33f0d10bab5c0d68a006844f7eda264_d88a182a.jpg';

export function ChatLogo({ size = 28, className = '', framed = false }: ChatLogoProps) {
  if (framed) {
    return (
      <div
        className={`relative inline-flex items-center justify-center rounded-full bg-white dark:bg-black border border-black/10 dark:border-white/15 overflow-hidden shrink-0 ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={OFFICIAL_LOGO_PATH}
          alt="ChatGPT logo"
          referrerPolicy="no-referrer"
          className="w-[78%] h-[78%] object-contain dark:invert select-none"
        />
      </div>
    );
  }

  return (
    <img
      src={OFFICIAL_LOGO_PATH}
      alt="ChatGPT logo"
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      className={`object-contain rounded-full dark:invert select-none shrink-0 ${className}`}
    />
  );
}
