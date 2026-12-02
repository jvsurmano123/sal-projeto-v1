import {
  errosDaTabelaDeForrageiras,
  type ErroDaTabelaDeForrageiras,
  type ErroDeParametrosDaForrageira,
  type ForrageiraInformada,
  type TabelaDeForrageirasInformada,
} from '@central/dominio';
import { formatarNumero } from './formatos.ts';

export type CampoNumericoDaLinha =
  'producaoPotencial' | 'diferimento' | 'densidadeEmKgMsPorCm' | 'diasDeSafra' | 'entradaEmCm' | 'saidaEmCm';

export type CampoDaLinha = 'nome' | CampoNumericoDaLinha;

export type LinhaInvalida = {
  readonly campos: ReadonlyArray<CampoDaLinha>;
  readonly mensagem: string;
};

const ROTULO_DO_CAMPO: Readonly<Record<CampoDaLinha, string>> = {
  nome: 'nome',
  producaoPotencial: 'produção',
  diferimento: 'diferimento',
  densidadeEmKgMsPorCm: 'densidade',
  diasDeSafra: 'safra',
  entradaEmCm: 'entrada',
  saidaEmCm: 'saída',
};

const MENSAGEM_DO_PARAMETRO: Readonly<Record<Exclude<CampoNumericoDaLinha, 'entradaEmCm' | 'saidaEmCm'>, string>> = {
  producaoPotencial: 'Informe a produção (maior que zero)',
  diferimento: 'Informe o diferimento (zero ou mais)',
  densidadeEmKgMsPorCm: 'Informe a densidade (maior que zero)',
  diasDeSafra: 'Safra de 1 a 364 dias',
};

function invalidaDosParametros(motivo: ErroDeParametrosDaForrageira): LinhaInvalida {
  switch (motivo.codigo) {
    case 'parametro_da_forrageira_invalido':
      return { campos: [motivo.campo], mensagem: MENSAGEM_DO_PARAMETRO[motivo.campo] };
    case 'diferimento_acima_da_producao_potencial':
      return {
        campos: ['diferimento'],
        mensagem: `Acima da produção (máx. ${formatarNumero(motivo.producaoPotencial)})`,
      };
    case 'alturas_de_manejo_invalidas':
      return { campos: ['entradaEmCm', 'saidaEmCm'], mensagem: 'Saída menor que a entrada, as duas em cm' };
  }
}

function linhaInvalida(erro: ErroDaTabelaDeForrageiras): LinhaInvalida {
  switch (erro.codigo) {
    case 'forrageira_invalida':
      return invalidaDosParametros(erro.motivo);
    case 'forrageira_sem_nome':
    case 'codigo_da_forrageira_invalido':
      return { campos: ['nome'], mensagem: 'Informe o nome da forrageira' };
    case 'forrageira_sem_sigla':
      return { campos: ['nome'], mensagem: 'Informe a sigla da forrageira' };
    case 'nome_da_forrageira_repetido':
    case 'codigo_da_forrageira_repetido':
      return { campos: ['nome'], mensagem: 'Já existe uma forrageira com esse nome' };
    case 'tabela_de_forrageiras_vazia':
      return { campos: [], mensagem: 'A tabela precisa de ao menos uma forrageira' };
  }
}

export function linhasInvalidas(tabela: TabelaDeForrageirasInformada): ReadonlyMap<number, LinhaInvalida> {
  return new Map(errosDaTabelaDeForrageiras(tabela).map(({ indice, erro }) => [indice, linhaInvalida(erro)]));
}

function nomeDaLinha(forrageira: ForrageiraInformada | undefined, indice: number) {
  const nome = forrageira?.nome.trim() ?? '';
  return nome === '' ? `Nova forrageira ${String(indice + 1)}` : nome;
}

export function motivoDoBloqueioDasForrageiras(
  tabela: TabelaDeForrageirasInformada,
  invalidas: ReadonlyMap<number, LinhaInvalida>,
  proximaVersao: number,
) {
  if (invalidas.size === 0) return undefined;
  const celulas = [...invalidas.values()].reduce((total, linha) => total + Math.max(linha.campos.length, 1), 0);
  const detalhe = [...invalidas]
    .map(([indice, linha]) => {
      const campos = linha.campos.map((campo) => ROTULO_DO_CAMPO[campo]).join(' e ');
      return `${nomeDaLinha(tabela.forrageiras[indice], indice)} · ${campos}`;
    })
    .join('; ');
  const quantas = celulas === 1 ? '1 célula inválida' : `${String(celulas)} células inválidas`;
  return `"Publicar v${String(proximaVersao)}" fica desligado até corrigir ${quantas} (${detalhe}).`;
}

function valorDoCampo(forrageira: ForrageiraInformada, campo: CampoNumericoDaLinha): number | undefined {
  const { parametros } = forrageira;
  if (campo === 'entradaEmCm' || campo === 'saidaEmCm') {
    return parametros.alturas === 'sem_altura' ? undefined : parametros.alturas[campo];
  }
  return parametros[campo];
}

export const CAMPOS_NUMERICOS: ReadonlyArray<CampoNumericoDaLinha> = [
  'producaoPotencial',
  'diferimento',
  'densidadeEmKgMsPorCm',
  'diasDeSafra',
  'entradaEmCm',
  'saidaEmCm',
];

export function lerCampo(forrageira: ForrageiraInformada, campo: CampoNumericoDaLinha): number {
  return valorDoCampo(forrageira, campo) ?? Number.NaN;
}

function alturasCom(
  alturas: ForrageiraInformada['parametros']['alturas'],
  campo: 'entradaEmCm' | 'saidaEmCm',
  valor: number,
): ForrageiraInformada['parametros']['alturas'] {
  const atuais = alturas === 'sem_altura' ? { entradaEmCm: Number.NaN, saidaEmCm: Number.NaN } : alturas;
  const novas = { ...atuais, [campo]: valor };
  return Number.isNaN(novas.entradaEmCm) && Number.isNaN(novas.saidaEmCm) ? 'sem_altura' : novas;
}

export function comCampo(forrageira: ForrageiraInformada, campo: CampoNumericoDaLinha, valor: number) {
  const { parametros } = forrageira;
  if (campo === 'entradaEmCm' || campo === 'saidaEmCm') {
    return { ...forrageira, parametros: { ...parametros, alturas: alturasCom(parametros.alturas, campo, valor) } };
  }
  return { ...forrageira, parametros: { ...parametros, [campo]: valor } };
}

export function contarAlteracoes(
  tabela: TabelaDeForrageirasInformada,
  base: TabelaDeForrageirasInformada | undefined,
): number {
  if (base === undefined) return 0;
  return tabela.forrageiras.reduce((total, forrageira) => {
    const anterior = base.forrageiras.find(({ codigo }) => codigo === forrageira.codigo);
    if (anterior === undefined) return total + 1;
    const mudadas = CAMPOS_NUMERICOS.filter(
      (campo) => !Object.is(valorDoCampo(forrageira, campo), valorDoCampo(anterior, campo)),
    );
    return total + mudadas.length;
  }, 0);
}
