interface GentleTalkLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showTagline?: boolean
}

/** Original minimal SVG logo: soft speech bubble embracing a gentle leaf / care curve. */
export function GentleTalkLogo({ size = 'md', showTagline = false }: GentleTalkLogoProps) {
  const iconDim = size === 'sm' ? 28 : size === 'lg' ? 40 : 34
  const textClass =
    size === 'sm'
      ? 'text-[17px]'
      : size === 'lg'
        ? 'text-[23px]'
        : 'text-[19px]'

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="36" height="36" rx="12" fill="#223D31" />
        {/* Soft speech bubble outline */}
        <path
          d="M11.5 18.2C11.5 13.7 15.3 10.5 20.2 10.5C25.1 10.5 28.9 13.8 28.9 18.2C28.9 22.6 25.1 25.9 20.2 25.9C18.6 25.9 17.1 25.5 15.8 24.9L11.8 27.6C11.3 27.9 10.8 27.5 11.0 27.0L12.3 22.8C11.8 21.4 11.5 19.9 11.5 18.2Z"
          stroke="#FAF8F4"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Subtle caring leaf / human connection curve inside */}
        <path
          d="M15.8 19.8C17.2 17.3 19.8 15.4 23.8 15.4C23.5 18.9 21.5 21.4 18.1 21.7C17.1 21.8 16.3 21.0 15.8 19.8Z"
          fill="#9AB8A2"
        />
        <path
          d="M16.2 20.5C18.1 19.0 20.2 17.9 22.2 16.8"
          stroke="#223D31"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-none">
        <span className={`font-semibold tracking-[-0.02em] text-[#223D31] ${textClass}`}>
          Gentle<span className="font-normal text-[#5C7C66]">Talk</span>
        </span>
        {showTagline && (
          <p className="mt-1 text-[11px] font-medium tracking-[0.01em] text-[#565F59]">
            Practice conversations that matter.
          </p>
        )}
      </div>
    </div>
  )
}
