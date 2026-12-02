export function umaChamadaPorVez<T>(chamada: () => Promise<T>): () => Promise<T> {
  let emAndamento: Promise<T> | undefined;
  return () => {
    emAndamento ??= chamada().finally(() => {
      emAndamento = undefined;
    });
    return emAndamento;
  };
}
