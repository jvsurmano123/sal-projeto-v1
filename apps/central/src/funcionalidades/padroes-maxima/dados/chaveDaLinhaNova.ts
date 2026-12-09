let sequencia = 0;

export function chaveDaLinhaNova(): string {
  sequencia += 1;
  return `nova-${String(sequencia)}`;
}
