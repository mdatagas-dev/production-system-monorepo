export default function BrandLogo({ className = "w-7 h-7", ...props }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      {/* Blade 1 (Top-Right) - AC Airflow & Turbine */}
      <rect x="16" y="3.5" width="12" height="5.5" rx="2.75" className="fill-primary" />
      {/* Blade 2 (Bottom-Right) - Washing Machine Drum Spin */}
      <rect x="16" y="3.5" width="12" height="5.5" rx="2.75" transform="rotate(120 16 16)" className="fill-secondary" />
      {/* Blade 3 (Left) - Electronics Production Cycle */}
      <rect x="16" y="3.5" width="12" height="5.5" rx="2.75" transform="rotate(240 16 16)" className="fill-primary" />
      {/* Central Motor Axis Hub */}
      <circle cx="16" cy="16" r="3.5" className="fill-secondary" />
    </svg>
  );
}
