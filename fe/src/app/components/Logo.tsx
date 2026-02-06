interface LogoProps {
  className?: string;
  variant?: "default" | "white";
}

export function Logo({ className = "", variant = "default" }: LogoProps) {
  return (
    <img
      src="/logo.png.png"
      alt="CS-AI Logo"
      className={`object-contain ${className}`}
    />
  );
}