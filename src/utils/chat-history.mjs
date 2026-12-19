// Keep the most recent complete exchanges in memory, within the Worker limits.
export function boundedChatHistory(turns) {
  const recent = turns.slice(-6);
  let chars = recent.reduce((n, turn) => n + turn.content.length, 0);
  while (chars > 3200 && recent.length >= 2) {
    chars -= recent[0].content.length + recent[1].content.length;
    recent.splice(0, 2);
  }
  return recent;
}
