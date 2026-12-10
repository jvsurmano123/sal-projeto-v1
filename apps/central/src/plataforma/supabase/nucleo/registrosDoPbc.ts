import type { FalhaDeConexao, NotaDoIndicadorDaTelaDeVisao } from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { falhaDaPrimeiraResposta } from './auxiliaresDoPbc.ts';
import type { RegistrosDoPbc } from './montagemDoPbc.ts';

const LIMITE_DE_NOTAS = 50;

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
): Promise<Resultado<RegistrosDoPbc, FalhaDeConexao>> {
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
