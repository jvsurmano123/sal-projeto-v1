export type LocalizacaoDaFoto = {
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly precisaoM: number | null;
};

export const SEM_LOCALIZACAO: LocalizacaoDaFoto = { latitude: null, longitude: null, precisaoM: null };
const ESPERA_MAXIMA_EM_MS = 3000;
const IDADE_MAXIMA_EM_MS = 60_000;

export function localizacaoAtual(): Promise<LocalizacaoDaFoto> {
  if (!('geolocation' in navigator)) return Promise.resolve(SEM_LOCALIZACAO);
  return new Promise((resolver) => {
    const prazo = setTimeout(() => {
      resolver(SEM_LOCALIZACAO);
    }, ESPERA_MAXIMA_EM_MS);
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        clearTimeout(prazo);
        resolver({
          latitude: posicao.coords.latitude,
          longitude: posicao.coords.longitude,
          precisaoM: posicao.coords.accuracy,
        });
      },
      () => {
        clearTimeout(prazo);
        resolver(SEM_LOCALIZACAO);
      },
      { timeout: ESPERA_MAXIMA_EM_MS, maximumAge: IDADE_MAXIMA_EM_MS },
    );
  });
}

export type BuscaDaLocalizacao = {
  readonly conhecida: () => LocalizacaoDaFoto | null;
  readonly chegada: Promise<LocalizacaoDaFoto>;
};

export function procurarLocalizacao(): BuscaDaLocalizacao {
  let conhecida: LocalizacaoDaFoto | null = null;
  const chegada = localizacaoAtual().then((localizacao) => {
    conhecida = localizacao;
    return localizacao;
  });
  return { conhecida: () => conhecida, chegada };
}
