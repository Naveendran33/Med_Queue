export function BrandLogo({ dark = false, size = 'md', label }) {
  const iconSize = size === 'lg' ? 28 : 24;
  const fillColor = dark ? '#E8F0EC' : '#1B4332';

  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 26 26"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="9" y="2" width="8" height="22" rx="2.5" fill={fillColor} />
        <rect x="2" y="9" width="22" height="8" rx="2.5" fill={fillColor} />
      </svg>
      <span
        className={`font-bold tracking-[-0.025em] whitespace-nowrap ${
          size === 'lg' ? 'text-[20px] sm:text-[22px]' : 'text-[18px]'
        } ${dark ? 'text-[#f8f7f4]' : 'text-[#141413]'}`}
      >
        {label || 'MedQueue'}
      </span>
    </div>
  );
}
