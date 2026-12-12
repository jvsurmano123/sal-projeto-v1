export const SITUACOES_DO_CHAMADO = ['aberto', 'respondido'] as const;

export type SituacaoDoChamado = (typeof SITUACOES_DO_CHAMADO)[number];

export const CAMPOS_DOS_DADOS_TECNICOS = ['versao', 'aparelho', 'tela', 'conexao', 'ultimoErro'] as const;

export type CampoDosDadosTecnicos = (typeof CAMPOS_DOS_DADOS_TECNICOS)[number];

export type DadosTecnicosDoChamado = {
  readonly versao: string;
  readonly aparelho: string;
  readonly tela: string;
  readonly conexao: 'online' | 'offline';
  readonly ultimoErro: string | null;
};

export const TAMANHO_MAXIMO_DA_DESCRICAO_DO_CHAMADO = 2000;
export const TAMANHO_MAXIMO_DA_RESPOSTA_DO_CHAMADO = 2000;
export const TAMANHO_MAXIMO_DA_ROTA_DO_CHAMADO = 300;
export const TAMANHO_MAXIMO_DO_DADO_TECNICO = 300;

const ESCONDIDO = '[removido]';

const PADROES_DE_SEGREDO: ReadonlyArray<RegExp> = [
  /eyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]*/g,
  /\bbearer\s+[\w.~+/=-]+/gi,
  /\b(?:sb_secret|sb_publishable|sk|pk|rk)_[\w-]{8,}/gi,
  /\b(senha|password|passwd|pwd|token|access_token|refresh_token|apikey|api_key|chave|secret|segredo|authorization)\b\s*[:=]\s*\S+/gi,
  /([?&](?:token|access_token|refresh_token|apikey|api_key|key|code|senha|password)=)[^&#\s]+/gi,
];

export function semSegredos(texto: string): string {
  return PADROES_DE_SEGREDO.reduce(
    (limpo, padrao) =>
      limpo.replace(padrao, (_trecho: string, prefixo: unknown) =>
        typeof prefixo === 'string' && prefixo.endsWith('=') ? `${prefixo}${ESCONDIDO}` : ESCONDIDO,
      ),
    texto,
  );
}

function curto(texto: string): string {
  return semSegredos(texto).slice(0, TAMANHO_MAXIMO_DO_DADO_TECNICO);
}

export function dadosTecnicosSemSegredo(informados: DadosTecnicosDoChamado): DadosTecnicosDoChamado {
  return {
    versao: curto(informados.versao),
    aparelho: curto(informados.aparelho),
    tela: curto(informados.tela),
    conexao: informados.conexao,
    ultimoErro: informados.ultimoErro === null ? null : curto(informados.ultimoErro),
  };
}

export function rotaSemSegredo(rota: string): string {
  const semConsulta = rota.split(/[?#]/u)[0] ?? '';
  return semSegredos(semConsulta).slice(0, TAMANHO_MAXIMO_DA_ROTA_DO_CHAMADO);
}
