export function rolarParaVisivel(elemento: HTMLElement): void {
  const rolar = Reflect.get(elemento, 'scrollIntoView');
  if (typeof rolar === 'function') rolar.call(elemento, { block: 'center' });
}
