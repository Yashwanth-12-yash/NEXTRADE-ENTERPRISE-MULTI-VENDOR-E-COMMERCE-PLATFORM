import { Star } from "lucide-react";

export default function RatingStars({ rating = 0, count = null, size = "sm" }) {
  const num = Number(rating || 0);
  const iconCls = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconCls} ${
              star <= Math.round(num)
                ? "fill-amber-400 text-amber-400"
                : "text-slate-300 dark:text-slate-600"
            }`}
          />
        ))}
      </div>
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        {num.toFixed(1)}
      </span>
      {count !== null && (
        <span className="text-xs text-slate-500 dark:text-slate-400">({count})</span>
      )}
    </div>
  );
}
