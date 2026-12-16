type TitleBarProps = {
  filename: string;
  modeLabel: string;
};

export default function TitleBar({ filename, modeLabel }: TitleBarProps) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#0c121c] px-3 py-2.5 sm:px-4">
      <span className="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full bg-[#ff5f57]" />
      <span className="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full bg-[#febc2e]" />
      <span className="h-2.5 w-2.5 shrink-0 cursor-pointer rounded-full bg-[#28c840]" />
      <span className="ml-1 min-w-0 flex-1 truncate text-center font-mono text-2xs text-slate-500">
        {filename}
      </span>
      <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-slate-600">
        {modeLabel}
      </span>
    </div>
  );
}
