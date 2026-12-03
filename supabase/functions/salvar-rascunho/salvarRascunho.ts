import {
  esquemaDeSalvarRascunhoDoDocumento,
  type RascunhoSalvo,
  type SalvarRascunhoDoDocumento,
  type TipoDoDocumentoDoNucleo,
} from '@central/contratos';
import { falha, sucesso, versaoVigente, type DocumentoVersionado, type Resultado } from '@central/dominio';
import {
  abrirPedidoNaFazenda,
  type PedidoNaFazenda,
  type ServidorDosDocumentosDoNucleo,
} from '../_compartilhado/documentosDoNucleo.ts';
import { comErrosDaGravacao } from '../_compartilhado/errosDaGravacao.ts';
import { falhaDoCasoDeUso, type ErroDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { FalhaNaFuncao } from '../_compartilhado/resposta.ts';

type Salvo = Resultado<DocumentoVersionado<unknown> & { readonly revisao: number }, ErroDoCasoDeUso>;

function respostaDoRascunho(tipo: TipoDoDocumentoDoNucleo, salvo: Salvo): Resultado<RascunhoSalvo, FalhaNaFuncao> {
  if (!salvo.ok) return falha(falhaDoCasoDeUso(salvo.erro));
  return sucesso({
    tipo,
    versaoVigente: versaoVigente(salvo.valor)?.numero ?? null,
    baseadoNa: salvo.valor.rascunho?.baseadoNa ?? null,
    revisao: salvo.valor.revisao,
  });
}

function salvarRascunhoDoPan(
  { autor, casosDeUso }: PedidoNaFazenda,
  entrada: Extract<SalvarRascunhoDoDocumento, { tipo: 'pan' }>,
): Promise<Salvo> {
  const pedido = { usuario: autor, fazendaId: entrada.fazendaId, ano: entrada.ano };
  const { alteracao } = entrada;
  switch (alteracao.acao) {
    case 'criar':
      return casosDeUso.criarRascunhoDoPan(pedido);
    case 'preencher_com_uso_atual':
      return casosDeUso.preencherComUsoAtual(pedido);
    case 'editar_celula':
      return casosDeUso.editarCelulaDoPan({
        ...pedido,
        revisao: alteracao.revisao,
        categoria: alteracao.categoria,
        mes: alteracao.mes,
        celula: alteracao.celula,
      });
    case 'editar_cabecas':
      return casosDeUso.editarCabecasPlanejadas({
        ...pedido,
        revisao: alteracao.revisao,
        categoria: alteracao.categoria,
        mes: alteracao.mes,
        cabecas: alteracao.cabecas,
      });
  }
}

function salvarRascunhoDosPlanos(
  { autor: usuario, casosDeUso }: PedidoNaFazenda,
  entrada: Extract<SalvarRascunhoDoDocumento, { tipo: 'calendario_sanitario' | 'tratos' }>,
): Promise<Salvo> {
  const { fazendaId, ano, revisao } = entrada;
  if (entrada.tipo === 'calendario_sanitario') {
    return casosDeUso.salvarRascunhoDoCalendarioSanitario({
      usuario,
      fazendaId,
      ano,
      revisao,
      calendario: { itens: entrada.itens },
    });
  }
  return casosDeUso.salvarRascunhoDosTratos({
    usuario,
    fazendaId,
    ano,
    revisao,
    plano: { operacoes: entrada.operacoes },
  });
}

function salvarNoCasoDeUso(pedido: PedidoNaFazenda, entrada: SalvarRascunhoDoDocumento): Promise<Salvo> {
  const { autor: usuario, fazenda, casosDeUso } = pedido;
  switch (entrada.tipo) {
    case 'carga_suporte':
      return casosDeUso.salvarRecomendacaoDaLotacao({
        usuario,
        fazenda,
        revisao: entrada.revisao,
        epoca: entrada.epoca,
        recomendacao: entrada.recomendacao,
      });
    case 'planejamento_alimentar':
      return casosDeUso.salvarRascunhoDoPlanejamentoForrageiro({
        usuario,
        fazenda,
        ano: entrada.ano,
        revisao: entrada.revisao,
        premissas: entrada.premissas,
        recomendacao: entrada.recomendacao,
      });
    case 'pan':
      return salvarRascunhoDoPan(pedido, entrada);
    case 'calendario_sanitario':
    case 'tratos':
      return salvarRascunhoDosPlanos(pedido, entrada);
  }
}

export function definirSalvarRascunho(
  servidor: ServidorDosDocumentosDoNucleo,
): DefinicaoDaFuncao<SalvarRascunhoDoDocumento, RascunhoSalvo> {
  return {
    nome: 'salvar-rascunho',
    entrada: esquemaDeSalvarRascunhoDoDocumento,
    executar: async (entrada, { usuario, log }) => {
      const pedido = await abrirPedidoNaFazenda(servidor, usuario.id, entrada.fazendaId);
      if (!pedido.ok) return pedido;
      const salvo = await comErrosDaGravacao(async () =>
        respostaDoRascunho(entrada.tipo, await salvarNoCasoDeUso(pedido.valor, entrada)),
      );
      if (salvo.ok) log.com({ fazendaId: entrada.fazendaId }).informar(`rascunho de ${entrada.tipo} salvo`);
      return salvo;
    },
  };
}
