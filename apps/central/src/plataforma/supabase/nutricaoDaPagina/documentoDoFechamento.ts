import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { formatarData, formatarDia, nomeDoMes } from './datas.ts';
import type { LinhaDaVersaoDoFechamento, PessoaDaFazenda } from './tiposDoFechamento.ts';

const DIAS_DE_VALIDADE_DO_LINK = 30;

function dataOuTraco(valor: string | null | undefined): string {
  return valor === null || valor === undefined ? '—' : formatarData(valor);
}

function versaoDaTela(versao: LinhaDaVersaoDoFechamento) {
  const publicada = versao.estado === 'publicada';
  return {
    versao: versao.numero,
    estado: publicada ? ('publicada' as const) : ('rascunho' as const),
    titulo: `v${String(versao.numero)} · ${publicada ? 'publicada' : 'rascunho'}`,
    selo: publicada ? 'Publicada' : 'Rascunho',
    detalhe: publicada ? `vigente desde ${formatarDia(versao.vigente_desde ?? versao.criado_em)}` : 'em edição',
    visualizacoes: [],
    mudouAposEntrega: null,
  };
}

export function documentoDoFechamento({
  versoes,
  pessoas,
  mes,
  ano,
  textoDasCategorias,
}: {
  readonly versoes: ReadonlyArray<LinhaDaVersaoDoFechamento>;
  readonly pessoas: ReadonlyArray<PessoaDaFazenda>;
  readonly mes: number;
  readonly ano: number;
  readonly textoDasCategorias: string;
}): DocumentoDoFechamentoDaTelaDeNutricao {
  const ordenadas = [...versoes].sort((a, b) => b.numero - a.numero);
  const publicada = ordenadas.find((versao) => versao.estado === 'publicada');
  const consultor = pessoas.find((pessoa) => pessoa.papel === 'consultor_responsavel');
  const gestor = pessoas.find((pessoa) => pessoa.papel === 'gerente' || pessoa.papel === 'admin');
  return {
    nome: `Fechamento de consumo · ${nomeDoMes(mes)} ${String(ano)}`,
    versaoNova: (ordenadas[0]?.numero ?? 0) + 1,
    vigenteDesde: dataOuTraco(publicada?.vigente_desde),
    consequencia:
      'O fechamento fica registrado com os dados até o último dia do mês. Meses passados continuam como foram publicados.',
    impacto: [],
    oQueMudou: textoDasCategorias,
    gestor: gestor?.nome ?? '—',
    consultorMarcado: 'nao',
    consultora: consultor?.nome ?? '—',
    emitidoEm: dataOuTraco(publicada?.publicado_em),
    linkDeEntrega: '—',
    validadeDoLinkDias: DIAS_DE_VALIDADE_DO_LINK,
    comentarioInicial: '',
    versoes: ordenadas.map(versaoDaTela),
  };
}
