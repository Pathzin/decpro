/* One drawn arrow for the whole public identity (1.5px stroke, square caps). */
export function Arrow({ direction = "right" }: { direction?: "right" | "left" | "up" | "down" }) {
  const rotate = { right: 0, down: 90, left: 180, up: -90 }[direction];
  return <span data-arrow="" aria-hidden="true" style={{ display: "inline-flex" }}>
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" style={{ transform: `rotate(${rotate}deg)` }}><path d="M2 8h11M9 4l4 4-4 4"/></svg>
  </span>;
}
