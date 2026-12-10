import { falha } from '@central/dominio';
import type { LeitorDaTela, PaginaDoCliente } from '@central/aplicacao';

const MOTIVO = 'A leitura ainda não vem do banco para esta tela.';

function leitor<T>(): LeitorDaTela<T> {
  return () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const paginaDoClienteIndisponivel: PaginaDoCliente = {
  visao: { pbc: leitor(), linhaDoTempo: leitor() },
  rebanho: {
    lotes: leitor(),
    detalhesDeLote: leitor(),
    projecao: leitor(),
    encerrados: leitor(),
    cadastroEmMassa: leitor(),
    historicos: leitor(),
    comprasEVendas: leitor(),
  },
  nutricao: {
    fechamento: leitor(),
    formulas: leitor(),
    dietaPlanejada: leitor(),
    confinamento: leitor(),
  },
  pastagem: {
    mapa: leitor(),
    tratos: leitor(),
    areasEChuva: leitor(),
    analise: leitor(),
  },
  planos: {
    planoTatico: leitor(),
    calendarioSanitario: leitor(),
    metas: leitor(),
  },
  estoque: {
    saldos: leitor(),
    projecaoDeInsumos: leitor(),
    tabelaDePrecos: leitor(),
  },
  rotina: {
    visitas: leitor(),
    acoes: leitor(),
    alertas: leitor(),
    revisoes: leitor(),
    sugestoes: leitor(),
    distribuicoes: leitor(),
  },
  documentos: {
    entregas: leitor(),
    cofre: leitor(),
    dossie: leitor(),
    retrospectiva: leitor(),
  },
  cadastro: {
    estrutura: leitor(),
    contrato: leitor(),
    configuracoes: leitor(),
    importacao: leitor(),
  },
};
