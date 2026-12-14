export default function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  action = null,
}) {
  const isCentered = align === 'center';

  return (
    <div
      className={`flex flex-col ${
        isCentered
          ? 'items-center text-center max-w-2xl mx-auto'
          : 'md:flex-row md:items-end justify-between gap-6'
      }`}
    >
      <div>
        {eyebrow && (
          <p className="text-xs uppercase tracking-[0.35em] text-[#C6A463] mb-2">{eyebrow}</p>
        )}
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif-display text-[#F8F6F2] leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm sm:text-base text-[#D6D1C7]/80 mt-3 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
