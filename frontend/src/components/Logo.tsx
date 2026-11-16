interface Props { size?: number }

export default function Logo({ size = 22 }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g transform="rotate(-45 32 32)">
        <path d="M32 18h-11a14 14 0 0 0 0 28h11z" fill="#fff" />
        <path d="M32 18h11a14 14 0 0 1 0 28h-11z" fill="#FDBA74" />
      </g>
    </svg>
  )
}
