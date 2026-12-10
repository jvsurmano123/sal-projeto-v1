import type { FalhaDeConexao, NotaDoIndicadorDaTelaDeVisao } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import type { EventoBruto } from './agregadosDoPbc.ts';
import type { ConsultaDaJanelaDaLinhaDeBase } from './antesEDepoisDoPbc.ts';

const LIMITE_DE_NOTAS = 50;
const LIMITE_DE_EVENTOS_DA_LINHA_DE_BASE = 2000;

export type NotasEImplantacaoDoPbc = {
  readonly notas: ReadonlyArray<NotaDoIndicadorDaTelaDeVisao>;
  readonly implantadaEm: string | null;
};

export function criarConsultaDaJanelaDaLinhaDeBase(
  cliente: ClienteSupabase,
  fazendaId: string,
): ConsultaDaJanelaDaLinhaDeBase {
  return async (inicio, fim) => {
    const resposta = await cliente
      .from('evento')
      .select('tipo, dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .in('tipo', ['pesagem', 'abate'])
      .in('situacao', ['aceito', 'em_revisao'])
      .gte('dia_fato', inicio)
      .lte('dia_fato', fim)
      .limit(LIMITE_DE_EVENTOS_DA_LINHA_DE_BASE);
    const falhaDaResposta = falhaDaPrimeiraResposta([resposta]);
    if (falhaDaResposta !== undefined) return falha(falhaDaResposta);
    const eventos: ReadonlyArray<EventoBruto> = resposta.data ?? [];
    return sucesso(eventos);
  };
}

type LinhaDaNota = {
  readonly id: string;
  readonly texto: string;
  readonly visibilidade: string;
  readonly autor_nome: string;
  readonly criado_em: string;
};

function diaDaNota(criadoEm: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
    new Date(criadoEm),
  );
}

export function notaDaTela(linha: LinhaDaNota): NotaDoIndicadorDaTelaDeVisao {
  return {
    id: linha.id,
    visibilidade: linha.visibilidade === 'privada' ? 'privada' : 'publica',
    texto: linha.texto,
    autor: linha.autor_nome,
    data: diaDaNota(linha.criado_em),
  };
}

export async function lerRegistrosDoPbc(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Resultado<NotasEImplantacaoDoPbc, FalhaDeConexao>> {
  const [notas, implantacao] = await Promise.all([
    cliente
      .from('nota_do_pbc')
      .select('id, texto, visibilidade, autor_nome, criado_em')
      .eq('fazenda_id', fazendaId)
      .order('criado_em', { ascending: false })
      .limit(LIMITE_DE_NOTAS),
    cliente.rpc('implantacao_da_fazenda', { p_fazenda_id: fazendaId }),
  ]);
  const falhaDasRespostas = falhaDaPrimeiraResposta([notas, implantacao]);
  if (falhaDasRespostas !== undefined) return falha(falhaDasRespostas);
  return sucesso({
    notas: (notas.data ?? []).map(notaDaTela),
    implantadaEm: typeof implantacao.data === 'string' ? implantacao.data : null,
  });
}
