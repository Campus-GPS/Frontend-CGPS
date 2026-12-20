interface AppLogoProps {
  /** Width and height in pixels. */
  size?: number
  className?: string
}

/** The Campus GPS pin icon, the same picture as the installed app's icon. */
export default function AppLogo({ size = 32, className = 'app-logo' }: AppLogoProps) {
  return <img className={className} src="/app-icon.svg" alt="" width={size} height={size} />
}
