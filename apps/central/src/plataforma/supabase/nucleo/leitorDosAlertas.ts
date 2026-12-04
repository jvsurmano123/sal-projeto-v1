import type { DadosDaTela, DadosDosAlertasDaTelaDeRotina, Leitura } from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { alertasDaRotina, type AlertaLido } from './alertasDaRotina.ts';

const COLUNAS_DO_ALERTA = 'id, tipo, gravidade, titulo, detalhe';
const TIPOS = ['fazenda_sem_lancamentos', 'acao_vencida'] as const;
const GRAVIDADES = ['critico', 'atencao'] as const;

type LinhaDoAlerta = {
  readonly id: string;
  readonly tipo: string;
  readonly gravidade: string;
  readonly titulo: string;
  readonly detalhe: string;
};

function tipoDaLinha(valor: string) {
  return TIPOS.find((conhecido) => conhecido === valor);
}

function gravidadeDaLinha(valor: string) {
  return GRAVIDADES.find((conhecida) => conhecida === valor);
}

export function alertasLidos(linhas: readonly LinhaDoAlerta[]): readonly AlertaLido[] {
  return linhas.flatMap((linha) => {
    const tipo = tipoDaLinha(linha.tipo);
    const gravidade = gravidadeDaLinha(linha.gravidade);
    if (tipo === undefined || gravidade === undefined) return [];
    return [{ id: linha.id, tipo, gravidade, titulo: linha.titulo, detalhe: linha.detalhe }];
  });
}

export function criarLeitorDosAlertas(cliente: ClienteSupabase) {
  return async (fazendaId: string): Leitura<DadosDaTela<DadosDosAlertasDaTelaDeRotina>> => {
    const resposta = await cliente
      .from('alerta_da_fazenda')
      .select(COLUNAS_DO_ALERTA)
      .eq('fazenda_id', fazendaId)
      .eq('situacao', 'aberto')
      .order('aberto_em', { ascending: false });
    if (resposta.error !== null) return falha(falhaDaConsulta(resposta.status));
    return sucesso({ origem: 'real', conteudo: alertasDaRotina(alertasLidos(resposta.data)) });
  };
}
