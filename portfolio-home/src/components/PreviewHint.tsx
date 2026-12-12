/**
 * How to start a card's preview. Hover screens hover; touch screens play the card that
 * sits mid-screen (see ProjectCard), so each sees the sentence that fits it.
 */
export default function PreviewHint() {
  return (
    <>
      <span className="hint-hover">Hover a card to play its preview.</span>
      <span className="hint-touch">Previews play as each card scrolls to the middle of the screen.</span>
    </>
  )
}
