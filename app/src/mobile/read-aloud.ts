/** Reads the text with the browser's own voice. False when the browser can't. */
export function readAloud(parts: string[], done: () => void) {
  try {
    const synth = window.speechSynthesis
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false
    const u = new SpeechSynthesisUtterance(parts.map((p) => p.replace(/[.?!]$/, '')).join('. '))
    u.rate = 0.9
    u.onend = done
    u.onerror = done
    synth.cancel()
    synth.speak(u)
    return true
  } catch {
    return false
  }
}

export function stopReading() {
  try {
    window.speechSynthesis?.cancel()
  } catch {
    /* not supported */
  }
}
