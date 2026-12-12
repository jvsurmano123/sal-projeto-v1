import type { DadosTecnicosDoChamado } from '@central/dominio';

const SISTEMAS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Android\s([\d.]+)/u, 'Android'],
  [/(?:iPhone|iPad).*?OS\s([\d_]+)/u, 'iOS'],
  [/Windows NT\s([\d.]+)/u, 'Windows'],
  [/Mac OS X\s([\d_]+)/u, 'macOS'],
  [/CrOS/u, 'ChromeOS'],
  [/Linux/u, 'Linux'],
];

const NAVEGADORES: ReadonlyArray<readonly [RegExp, string]> = [
  [/Edg\/(\d+)/u, 'Edge'],
  [/SamsungBrowser\/(\d+)/u, 'Samsung Internet'],
  [/Firefox\/(\d+)/u, 'Firefox'],
  [/Chrome\/(\d+)/u, 'Chrome'],
  [/Version\/(\d+).*Safari/u, 'Safari'],
];

function primeiroQueCasa(texto: string, lista: ReadonlyArray<readonly [RegExp, string]>): string | null {
  for (const [padrao, nome] of lista) {
    const achado = padrao.exec(texto);
    if (achado === null) continue;
    const versao = achado[1]?.replaceAll('_', '.');
    return versao === undefined ? nome : `${nome} ${versao}`;
  }
  return null;
}

export function aparelhoResumido(agente: string): string {
  const partes = [primeiroQueCasa(agente, SISTEMAS), primeiroQueCasa(agente, NAVEGADORES)];
  const conhecidas = partes.filter((parte) => parte !== null);
  return conhecidas.length === 0 ? 'Aparelho não identificado' : conhecidas.join(' · ');
}

export function criarLeitorDosDadosTecnicos(
  janela: Window,
  origem: { readonly versao: string; readonly ultimoErro: () => string | null },
): () => DadosTecnicosDoChamado {
  return () => ({
    versao: origem.versao,
    aparelho: aparelhoResumido(janela.navigator.userAgent),
    tela: `${String(janela.innerWidth)}×${String(janela.innerHeight)}`,
    conexao: janela.navigator.onLine ? 'online' : 'offline',
    ultimoErro: origem.ultimoErro(),
  });
}
