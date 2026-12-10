// Purely decorative 8x8 grid — pure CSS, no image, so it's weightless and
// themes with a single CSS variable change (see .chessboard in globals.css).
export default function Chessboard({ className }: { className?: string }) {
  return (
    <div className={`chessboard overflow-hidden rounded-card border border-line ${className ?? ''}`}>
      {Array.from({ length: 64 }).map((_, i) => (
        <div key={i} />
      ))}
    </div>
  )
}
