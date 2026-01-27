interface LogoProps {
  className?: string;
  variant?: "default" | "white";
}

export function Logo({ className = "", variant = "default" }: LogoProps) {
  const textColor = variant === "white" ? "#FFFFFF" : "#2563EB"; // blue-600
  const accentColor = variant === "white" ? "#FFFFFF" : "#3B82F6"; // blue-500
  
  return (
    <svg
      className={className}
      viewBox="0 0 280 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* CS Text */}
      <text
        x="20"
        y="55"
        fill={textColor}
        fontSize="48"
        fontWeight="700"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      >
        CS
      </text>
      
      {/* Magnifying Glass Icon */}
      <g transform="translate(110, 20)">
        {/* Glass circle */}
        <circle
          cx="20"
          cy="20"
          r="15"
          stroke={accentColor}
          strokeWidth="4"
          fill="none"
        />
        {/* Handle */}
        <line
          x1="31"
          y1="31"
          x2="42"
          y2="42"
          stroke={accentColor}
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Inner detail */}
        <circle
          cx="20"
          cy="20"
          r="8"
          stroke={accentColor}
          strokeWidth="2"
          fill="none"
          opacity="0.5"
        />
      </g>
      
      {/* AI Text */}
      <text
        x="175"
        y="55"
        fill={textColor}
        fontSize="48"
        fontWeight="700"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
      >
        AI
      </text>
    </svg>
  );
}