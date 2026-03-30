"use client";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readonly?: boolean;
}

export default function StarRating({ value, onChange, readonly }: StarRatingProps) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(star)}
          className={`text-lg ${readonly ? "cursor-default" : "cursor-pointer"} ${
            star <= value ? "text-yellow-400" : "text-gray-300"
          }`}
        >
          {star <= value ? "★" : "☆"}
        </button>
      ))}
    </div>
  );
}
