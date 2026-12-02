import { WASTE_CATEGORY_META } from "@/lib/constants";
import type { WasteCategory } from "@/types/marketplace";

export function WasteCategoryGlyph({
  category,
  size = 20,
}: {
  category: WasteCategory;
  size?: number;
}) {
  const color = WASTE_CATEGORY_META[category].swatchColor;

  if (category === "PLASTIC") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9.5 3h5M10 3v2.4l-2.2 2.4A2 2 0 0 0 7.2 9.2V19a2 2 0 0 0 2 2h5.6a2 2 0 0 0 2-2V9.2a2 2 0 0 0-.6-1.4L14 5.4V3"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 13h9"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
    );
  }

  if (category === "PAPER_CARDBOARD") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M3.5 8.5 12 4l8.5 4.5v7L12 20l-8.5-4.5v-7Z"
          stroke={color}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M3.5 8.5 12 13l8.5-4.5M12 13v7"
          stroke={color}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M7.8 6.2 16.2 10.7"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
    );
  }

  if (category === "METAL_IRON") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 4.5 18.5 8.2v7.6L12 19.5l-6.5-3.7V8.2L12 4.5Z"
          stroke={color}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <circle
          cx="12"
          cy="12"
          r="2.8"
          stroke={color}
          strokeWidth="1.8"
        />
      </svg>
    );
  }

  if (category === "GLASS") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 4h6M9.5 4v2.5L7.5 9v10a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2V9l-2-2.5V4"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 11.5v5"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="6.5"
        y="6.5"
        width="11"
        height="11"
        rx="2.2"
        stroke={color}
        strokeWidth="1.9"
      />
      <rect
        x="9.8"
        y="9.8"
        width="4.4"
        height="4.4"
        rx="0.8"
        fill={color}
        fillOpacity="0.25"
        stroke={color}
        strokeWidth="1.5"
      />
      <path
        d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
