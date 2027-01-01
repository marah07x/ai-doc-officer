// The large burgundy triangles of the login page. They lie on top of each other
// and are only decoration.
// shapes: a list of [shade, path]. Shade 0 is the darkest, and the last shape is
// on top. The colors --art-0 to --art-5 are in index.css.
function Triangles({ width, height, shapes, hasBackground }) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <filter
          id="art-shadow"
          colorInterpolationFilters="sRGB"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feDropShadow
            dx="0"
            dy="14"
            stdDeviation="20"
            floodColor="#16040a"
            floodOpacity="0.5"
          />
        </filter>
        {[0, 1, 2, 3, 4].map((shade) => (
          <linearGradient
            key={shade}
            id={`art-${shade}`}
            x1="0"
            y1="0"
            x2="0.6"
            y2="1"
          >
            <stop offset="0" stopColor={`var(--art-${shade + 1})`} />
            <stop offset="0.75" stopColor={`var(--art-${shade})`} />
          </linearGradient>
        ))}
      </defs>
      {hasBackground && (
        <rect width={width} height={height} fill="url(#art-2)" />
      )}
      {shapes.map(([shade, shape]) => (
        <path
          key={shape}
          d={shape}
          fill={`url(#art-${shade})`}
          filter="url(#art-shadow)"
        />
      ))}
    </svg>
  )
}

export default Triangles
