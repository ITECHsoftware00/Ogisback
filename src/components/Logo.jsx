const sizes = { xs: 22, sm: 26, md: 32, lg: 42, xl: 52 };

export default function Logo({ size = 'md', wordmark = true, className = '' }) {
  const height = sizes[size] ?? sizes.md;
  return <span className={'inline-flex items-center text-[#382634] dark:text-[#f4eee6] ' + className}
    style={{ gap: height * .18 }}>
    <svg width={height * 1.1} height={height} viewBox="0 0 37 32" role={wordmark ? undefined : 'img'}
      aria-label={wordmark ? undefined : 'OgisBack'} aria-hidden={wordmark || undefined}>
      <g fill="none" stroke="currentColor" strokeWidth="4.8"><circle cx="11" cy="20" r="7.2" /><circle cx="26" cy="20" r="7.2" /><path d="M18.8 20V4" /></g>
    </svg>
    {wordmark && <span style={{fontFamily:"'Space Grotesk', sans-serif",fontWeight:700,fontSize:height * .85,letterSpacing:'-.075em',lineHeight:1}}>ogisback</span>}
  </span>;
}
