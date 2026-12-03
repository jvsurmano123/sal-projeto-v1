import { sucesso } from '../compartilhado/resultado.ts';
import {
  acharInsumo,
  baixarInsumos,
  ehCabecas,
  emGramas,
  idDerivado,
  recusar,
  somarQuilosDoCampo,
  trocarInsumo,
  type AplicacaoNoPacote,
  type ContextoDoFato,
} from './apoio.ts';
import type { PayloadsDoCampo } from './lancamento.ts';
import type { CamadaDoCampo, FormulaDoCampo, PacoteDoCampo, SuplementoDoCampo } from './pacoteDoCampo.ts';

const GRAMAS_POR_QUILO = 1000;

export function formulaVigente(pacote: PacoteDoCampo, suplementoId: string, dia: string): FormulaDoCampo | undefined {
  return pacote.formulas
    .filter((formula) => formula.suplementoId === suplementoId && formula.vigenteDesde <= dia)
    .reduce<FormulaDoCampo | undefined>(
      (vigente, formula) =>
        vigente === undefined ||
        formula.vigenteDesde > vigente.vigenteDesde ||
        (formula.vigenteDesde === vigente.vigenteDesde && formula.numero > vigente.numero)
          ? formula
          : vigente,
      undefined,
    );
}

export function quilosDaBatida(
  formula: FormulaDoCampo,
  pesoDoSacoKg: number,
  sacos: number,
): ReadonlyArray<{ readonly insumoId: string; readonly quilos: number }> {
  return formula.ingredientes.map(({ insumoId, inclusao }) => ({
    insumoId,
    quilos: (emGramas(inclusao * pesoDoSacoKg) * sacos) / GRAMAS_POR_QUILO,
  }));
}

export function aplicarBatida(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['batida'],
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  const suplemento = pacote.suplementos.find(({ id }) => id === payload.suplementoId);
  if (suplemento === undefined) return recusar('suplemento_nao_encontrado', 'suplementoId');
  if (suplemento.pesoDoSacoKg === null) return recusar('sem_peso_do_saco', 'suplementoId');
  if (!ehCabecas(payload.sacos)) return recusar('sacos_invalidos', 'sacos');
  const formula = formulaVigente(pacote, suplemento.id, contexto.dia);
  if (formula?.id !== payload.formulaVersaoId) return recusar('formula_nao_vigente', 'formulaVersaoId');
  const usados = [...quilosDaBatida(formula, suplemento.pesoDoSacoKg, payload.sacos), ...payload.extras];
  const baixado = baixarInsumos(pacote, usados);
  return baixado.ok ? sucesso(guardarCamada(baixado.valor, suplemento, novaCamada(payload, contexto))) : baixado;
}

function novaCamada(payload: PayloadsDoCampo['batida'], contexto: ContextoDoFato): CamadaDoCampo {
  return {
    id: idDerivado(contexto.id, 1),
    suplementoId: payload.suplementoId,
    formulaVersaoId: payload.formulaVersaoId,
    batidaEventoId: contexto.id,
    produzidaEm: contexto.dia,
    sacosProduzidos: payload.sacos,
    sacosRestantes: payload.sacos,
  };
}

function trocarSacos(pacote: PacoteDoCampo, suplemento: SuplementoDoCampo, sacos: number): PacoteDoCampo {
  return {
    ...pacote,
    suplementos: pacote.suplementos.map((atual) => (atual.id === suplemento.id ? { ...suplemento, sacos } : atual)),
  };
}

function guardarCamada(pacote: PacoteDoCampo, suplemento: SuplementoDoCampo, camada: CamadaDoCampo): PacoteDoCampo {
  const comSacos = trocarSacos(pacote, suplemento, (suplemento.sacos ?? 0) + camada.sacosProduzidos);
  return { ...comSacos, camadas: [...comSacos.camadas, camada] };
}

export function controlaProdutoPronto(pacote: PacoteDoCampo, suplementoId: string): boolean {
  return pacote.formulas.some((formula) => formula.suplementoId === suplementoId);
}

export function baixarSacosProntos(
  pacote: PacoteDoCampo,
  suplemento: SuplementoDoCampo,
  sacos: number,
): AplicacaoNoPacote {
  if (!controlaProdutoPronto(pacote, suplemento.id)) return sucesso(pacote);
  const disponivel = suplemento.sacos ?? 0;
  if (sacos > disponivel) return recusar('produto_pronto_insuficiente', 'sacos', disponivel);
  let faltam = sacos;
  const camadas = [...pacote.camadas]
    .sort((uma, outra) => uma.produzidaEm.localeCompare(outra.produzidaEm))
    .map((camada) => {
      if (camada.suplementoId !== suplemento.id) return camada;
      const tirados = Math.min(faltam, camada.sacosRestantes);
      faltam -= tirados;
      return tirados === 0 ? camada : { ...camada, sacosRestantes: camada.sacosRestantes - tirados };
    });
  return sucesso({ ...trocarSacos(pacote, suplemento, disponivel - sacos), camadas });
}

export function quilosDaEntrada(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['estoque_entrada'],
): number | undefined {
  if (payload.embalagemId === null) return payload.embalagens;
  const embalagem = pacote.embalagens.find(
    ({ id, insumoId }) => id === payload.embalagemId && insumoId === payload.insumoId,
  );
  return embalagem === undefined ? undefined : emGramas(embalagem.quilos * payload.embalagens) / GRAMAS_POR_QUILO;
}

export function aplicarEntrada(pacote: PacoteDoCampo, payload: PayloadsDoCampo['estoque_entrada']): AplicacaoNoPacote {
  const insumo = acharInsumo(pacote, payload.insumoId);
  if (insumo === undefined) return recusar('insumo_nao_encontrado', 'insumoId');
  const quilos = quilosDaEntrada(pacote, payload);
  if (quilos === undefined) return recusar('embalagem_nao_encontrada', 'embalagemId');
  if (!Number.isFinite(quilos) || emGramas(quilos) <= 0) return recusar('quantidade_invalida', 'embalagens');
  return sucesso(trocarInsumo(pacote, { ...insumo, quilos: somarQuilosDoCampo(insumo.quilos, quilos) }));
}

export function aplicarBaixa(pacote: PacoteDoCampo, payload: PayloadsDoCampo['estoque_baixa']): AplicacaoNoPacote {
  if (payload.motivo.trim() === '') return recusar('motivo_obrigatorio', 'motivo');
  if (payload.itens.length === 0) return recusar('sem_itens', 'itens');
  return baixarInsumos(pacote, payload.itens);
}

export function aplicarAjuste(pacote: PacoteDoCampo, payload: PayloadsDoCampo['estoque_ajuste']): AplicacaoNoPacote {
  const insumo = acharInsumo(pacote, payload.insumoId);
  if (insumo === undefined) return recusar('insumo_nao_encontrado', 'insumoId');
  if (payload.motivo.trim() === '') return recusar('motivo_obrigatorio', 'motivo');
  if (emGramas(payload.quilosContados) < 0) return recusar('quantidade_invalida', 'quilosContados');
  const diferenca = somarQuilosDoCampo(payload.quilosContados, -payload.saldoNaContagem);
  const quilos = somarQuilosDoCampo(insumo.quilos, diferenca);
  if (quilos < 0) return recusar('saldo_insuficiente', insumo.nome, insumo.quilos);
  return sucesso(trocarInsumo(pacote, { ...insumo, quilos }));
}
