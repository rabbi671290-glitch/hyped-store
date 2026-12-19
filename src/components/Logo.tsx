import { Link } from 'react-router-dom'

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <span
      className="brand-mark"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" width={size * 0.66} height={size * 0.66} fill="none">
        <path
          d="M8.5 7v18M23.5 7v18M8.5 16h7l7-5.5"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

interface LogoProps {
  name: string
  light?: boolean
  size?: number
  onClick?: () => void
}

export function Logo({ name, light = false, size = 34, onClick }: LogoProps) {
  return (
    <Link
      to="/"
      className={light ? 'brand brand-light' : 'brand'}
      onClick={onClick}
      aria-label={`${name} home`}
    >
      <BrandMark size={size} />
      <span className="brand-name">{name}</span>
    </Link>
  )
}
