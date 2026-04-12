export function tactileFeedback(duration = 15) {
  if ('vibrate' in navigator) {
    navigator.vibrate(duration);
  }
}
