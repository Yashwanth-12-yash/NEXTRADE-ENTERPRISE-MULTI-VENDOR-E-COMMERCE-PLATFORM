export default function NexTradeLogo({ light = false, size = "md" }) {
  const textSize = size === "lg" ? "text-2xl" : size === "sm" ? "text-lg" : "text-xl";
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-electric-600 via-electric-500 to-violetaccent-600 shadow-md shadow-electric-600/25">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.3">
          <path d="M5 18V6l7 8 7-8v12" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={`font-display font-extrabold tracking-tight ${textSize} ${light ? "text-white" : "text-navy-950 dark:text-white"}`}>
        NEX<span className="text-electric-500">TRADE</span>
      </span>
    </span>
  );
}
