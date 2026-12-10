import { LAYERS, tomatoPaths, type Face } from '../brand/tomato'

/** The pixel tomato in the current theme's colours. Sizes are whole multiples of 16, so every art pixel stays square. */
export function TomatoLogo({
  face,
  size = 32,
  className,
}: {
  face: Face
  size?: 16 | 32 | 48 | 64
  className?: string
}) {
  const paths = tomatoPaths(face)
  return (
    <svg
      className={className ? `tomato ${className}` : 'tomato'}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-face={face}
    >
      {LAYERS.map((l) => (
        <path key={l} className={`tomato__${l}`} d={paths[l]} />
      ))}
    </svg>
  )
}
