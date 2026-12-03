import { ehMesDoAno } from '../compartilhado/mesDoAno.ts';
import { ehPositivo } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const VERSAO_REGRA_DO_PLANO_DE_TRATOS = 1;

export type PastoInformadoDaOperacao = { readonly pastoId: string; readonly areaHa: number };

export type OperacaoInformadaDoTrato = {
  readonly id: string;
  readonly nome: string;
  readonly insumoId: string;
  readonly doseKgHa: number;
  readonly mes: number;
  readonly pastos: ReadonlyArray<PastoInformadoDaOperacao>;
};

export type PlanoDeTratosInformado = { readonly operacoes: ReadonlyArray<OperacaoInformadaDoTrato> };

export type PastoDoPlanoDeTratos = { readonly id: string; readonly areaOficialHa: number | null };

export type CadastroDoPlanoDeTratos = {
  readonly insumos: ReadonlyArray<string>;
  readonly pastos: ReadonlyArray<PastoDoPlanoDeTratos>;
};

type NoCampo = { readonly campo: string };

export type ErroDoPlanoDeTratos =
  | ({ readonly codigo: 'operacao_repetida'; readonly operacaoId: string } & NoCampo)
  | ({ readonly codigo: 'nome_vazio' } & NoCampo)
  | ({ readonly codigo: 'mes_do_ano_invalido'; readonly informado: number } & NoCampo)
  | ({ readonly codigo: 'dose_invalida'; readonly informado: number } & NoCampo)
  | ({ readonly codigo: 'insumo_fora_da_fazenda'; readonly insumoId: string } & NoCampo)
  | ({ readonly codigo: 'operacao_sem_pasto' } & NoCampo)
  | ({ readonly codigo: 'pasto_repetido'; readonly pastoId: string } & NoCampo)
  | ({ readonly codigo: 'pasto_fora_da_fazenda'; readonly pastoId: string } & NoCampo)
  | ({ readonly codigo: 'area_invalida'; readonly informado: number } & NoCampo)
  | ({ readonly codigo: 'pasto_sem_area_oficial'; readonly pastoId: string } & NoCampo)
  | ({
      readonly codigo: 'area_acima_da_oficial';
      readonly informado: number;
      readonly areaOficialHa: number;
    } & NoCampo);

type Erro = ErroDoPlanoDeTratos | undefined;

function erroDaOperacao(operacao: OperacaoInformadaDoTrato, campo: string, cadastro: CadastroDoPlanoDeTratos): Erro {
  if (operacao.nome.trim() === '') return { codigo: 'nome_vazio', campo: `${campo}.nome` };
  if (!ehMesDoAno(operacao.mes)) {
    return { codigo: 'mes_do_ano_invalido', campo: `${campo}.mes`, informado: operacao.mes };
  }
  if (!ehPositivo(operacao.doseKgHa)) {
    return { codigo: 'dose_invalida', campo: `${campo}.doseKgHa`, informado: operacao.doseKgHa };
  }
  if (!cadastro.insumos.includes(operacao.insumoId)) {
    return { codigo: 'insumo_fora_da_fazenda', campo: `${campo}.insumoId`, insumoId: operacao.insumoId };
  }
  if (operacao.pastos.length === 0) return { codigo: 'operacao_sem_pasto', campo: `${campo}.pastos` };
  return undefined;
}

function erroDaArea({ pastoId, areaHa }: PastoInformadoDaOperacao, campo: string, pasto: PastoDoPlanoDeTratos): Erro {
  if (!ehPositivo(areaHa)) return { codigo: 'area_invalida', campo: `${campo}.areaHa`, informado: areaHa };
  if (pasto.areaOficialHa === null) return { codigo: 'pasto_sem_area_oficial', campo: `${campo}.pastoId`, pastoId };
  if (areaHa > pasto.areaOficialHa) {
    return {
      codigo: 'area_acima_da_oficial',
      campo: `${campo}.areaHa`,
      informado: areaHa,
      areaOficialHa: pasto.areaOficialHa,
    };
  }
  return undefined;
}

function erroDosPastos(operacao: OperacaoInformadaDoTrato, campo: string, cadastro: CadastroDoPlanoDeTratos): Erro {
  const vistos = new Set<string>();
  for (const [indice, informado] of operacao.pastos.entries()) {
    const campoDoPasto = `${campo}.pastos.${String(indice)}`;
    const { pastoId } = informado;
    if (vistos.has(pastoId)) return { codigo: 'pasto_repetido', campo: `${campoDoPasto}.pastoId`, pastoId };
    vistos.add(pastoId);
    const pasto = cadastro.pastos.find(({ id }) => id === pastoId);
    if (pasto === undefined) return { codigo: 'pasto_fora_da_fazenda', campo: `${campoDoPasto}.pastoId`, pastoId };
    const erro = erroDaArea(informado, campoDoPasto, pasto);
    if (erro !== undefined) return erro;
  }
  return undefined;
}

export function validarPlanoDeTratos(
  plano: PlanoDeTratosInformado,
  cadastro: CadastroDoPlanoDeTratos,
): Resultado<PlanoDeTratosInformado, ErroDoPlanoDeTratos> {
  const vistas = new Set<string>();
  for (const [indice, operacao] of plano.operacoes.entries()) {
    const campo = `operacoes.${String(indice)}`;
    if (vistas.has(operacao.id))
      return falha({ codigo: 'operacao_repetida', campo: `${campo}.id`, operacaoId: operacao.id });
    vistas.add(operacao.id);
    const erro = erroDaOperacao(operacao, campo, cadastro) ?? erroDosPastos(operacao, campo, cadastro);
    if (erro !== undefined) return falha(erro);
  }
  return sucesso(plano);
}
