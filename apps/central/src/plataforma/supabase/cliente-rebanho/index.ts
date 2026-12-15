import type {
  DadosDaTela,
  DadosDeComprasEVendasDaTelaDeRebanho,
  DadosDoCadastroEmMassaDaTelaDeRebanho,
  DadosDosDetalhesDeLoteDaTelaDeRebanho,
  DadosDosEncerradosDaTelaDeRebanho,
  DadosDosHistoricosDaTelaDeRebanho,
  DadosDosLotesDaTelaDeRebanho,
  LeitorRebanho,
  Relogio,
  Leitura,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { mapearComprasEVendas } from './compras.ts';
import { falhaDaConsulta } from '../respostaDaLeitura.ts';
import { lerPesoDoSacoKg } from '../configuracaoDaFazenda.ts';
import {
  lerCategorias,
  lerEventos,
  lerLotes,
  lerLotesEncerrados,
  lerLotesParaCadastro,
  lerNomesDasPessoas,
  lerPastos,
  lerRacas,
  lerSuplementos,
} from './consultas.ts';
import { mapearDetalhesDosLotes } from './detalhes.ts';
import { mapearCadastroEmMassa, mapearEncerrados } from './encerrados.ts';
import { mapearHistoricos } from './historicos.ts';
import { mapearDadosDosLotes } from './lotes.ts';
import { lerProjecaoDaPagina } from './projecao.ts';
import { totalDeCabecas } from './composicao.ts';

export type LeitoresDaPaginaDoRebanho = Partial<LeitorRebanho>;

function comoTela<T>(conteudo: T): DadosDaTela<T> {
  return { origem: 'real', conteudo };
}

async function lerLotesDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDosLotesDaTelaDeRebanho>> {
  const [lotes, pastos, categorias, suplementos, encerrados, eventos] = await Promise.all([
    lerLotes(cliente, fazendaId),
    lerPastos(cliente, fazendaId),
    lerCategorias(cliente),
    lerSuplementos(cliente, fazendaId),
    lerLotesEncerrados(cliente, fazendaId),
    lerEventos(cliente, fazendaId),
  ]);
  if (!lotes.ok) return falha(lotes.erro);
  if (!pastos.ok) return falha(pastos.erro);
  if (!categorias.ok) return falha(categorias.erro);
  if (!suplementos.ok) return falha(suplementos.erro);
  if (!encerrados.ok) return falha(encerrados.erro);
  if (!eventos.ok) return falha(eventos.erro);
  return sucesso(
    comoTela(
      mapearDadosDosLotes({
        lotes: lotes.valor,
        pastos: pastos.valor,
        categorias: categorias.valor,
        suplementos: suplementos.valor,
        eventos: eventos.valor,
        encerrados: encerrados.valor.length,
      }),
    ),
  );
}

async function lerDetalhesDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDosDetalhesDeLoteDaTelaDeRebanho>> {
  const [lotes, pastos, categorias, suplementos, eventos, nomes, pesoDoSacoKg] = await Promise.all([
    lerLotes(cliente, fazendaId),
    lerPastos(cliente, fazendaId),
    lerCategorias(cliente),
    lerSuplementos(cliente, fazendaId),
    lerEventos(cliente, fazendaId),
    lerNomesDasPessoas(cliente, fazendaId),
    lerPesoDoSacoKg(cliente, fazendaId),
  ]);
  if (!lotes.ok) return falha(lotes.erro);
  if (!pastos.ok) return falha(pastos.erro);
  if (!categorias.ok) return falha(categorias.erro);
  if (!suplementos.ok) return falha(suplementos.erro);
  if (!eventos.ok) return falha(eventos.erro);
  return sucesso(
    comoTela(
      mapearDetalhesDosLotes({
        lotes: lotes.valor,
        pastos: pastos.valor,
        categorias: categorias.valor,
        suplementos: suplementos.valor,
        eventos: eventos.valor,
        nomes,
        pesoDoSacoKg,
      }),
    ),
  );
}

async function lerHistoricosDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDosHistoricosDaTelaDeRebanho>> {
  const [eventos, rebanho, pastos, nomes] = await Promise.all([
    lerEventos(cliente, fazendaId),
    lerLotes(cliente, fazendaId),
    lerPastos(cliente, fazendaId),
    lerNomesDasPessoas(cliente, fazendaId),
  ]);
  if (!eventos.ok) return falha(eventos.erro);
  if (!rebanho.ok) return falha(rebanho.erro);
  if (!pastos.ok) return falha(pastos.erro);
  const cabecas = rebanho.valor
    .filter((lote) => lote.situacao === 'ativo')
    .reduce((total, lote) => total + totalDeCabecas(lote.lote_composicao), 0);
  return sucesso(
    comoTela(
      mapearHistoricos({
        eventos: eventos.valor,
        lotes: rebanho.valor,
        pastos: pastos.valor,
        nomes,
        rebanhoAtual: cabecas,
      }),
    ),
  );
}

async function lerComprasDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDeComprasEVendasDaTelaDeRebanho>> {
  const [eventos, lotes, reais] = await Promise.all([
    lerEventos(cliente, fazendaId),
    lerLotesParaCadastro(cliente, fazendaId),
    cliente.rpc('ve_valores_em_reais', { p_fazenda_id: fazendaId }),
  ]);
  if (!eventos.ok) return falha(eventos.erro);
  if (!lotes.ok) return falha(lotes.erro);
  if (reais.error !== null) return falha(falhaDaConsulta(reais.status));
  const podeVerReais = reais.data ? 'sim' : 'nao';
  return sucesso(comoTela(mapearComprasEVendas(eventos.valor, lotes.valor, podeVerReais)));
}

async function lerEncerradosDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDosEncerradosDaTelaDeRebanho>> {
  const [lotes, pastos, eventos] = await Promise.all([
    lerLotes(cliente, fazendaId),
    lerPastos(cliente, fazendaId),
    lerEventos(cliente, fazendaId),
  ]);
  if (!lotes.ok) return falha(lotes.erro);
  if (!pastos.ok) return falha(pastos.erro);
  if (!eventos.ok) return falha(eventos.erro);
  return sucesso(comoTela(mapearEncerrados(lotes.valor, pastos.valor, eventos.valor)));
}

async function lerCadastroDaTela(
  cliente: ClienteSupabase,
  fazendaId: string,
): Leitura<DadosDaTela<DadosDoCadastroEmMassaDaTelaDeRebanho>> {
  const [lotes, pastos, categorias, racas, suplementos] = await Promise.all([
    lerLotesParaCadastro(cliente, fazendaId),
    lerPastos(cliente, fazendaId),
    lerCategorias(cliente),
    lerRacas(cliente, fazendaId),
    lerSuplementos(cliente, fazendaId),
  ]);
  if (!lotes.ok) return falha(lotes.erro);
  if (!pastos.ok) return falha(pastos.erro);
  if (!categorias.ok) return falha(categorias.erro);
  if (!racas.ok) return falha(racas.erro);
  if (!suplementos.ok) return falha(suplementos.erro);
  return sucesso(
    comoTela(
      mapearCadastroEmMassa({
        lotes: lotes.valor,
        pastos: pastos.valor,
        categorias: categorias.valor,
        racas: racas.valor,
        suplementos: suplementos.valor,
      }),
    ),
  );
}

export function criarLeitoresDaPaginaDoRebanho(cliente: ClienteSupabase, relogio: Relogio): LeitoresDaPaginaDoRebanho {
  return {
    lotes: (fazendaId) => lerLotesDaTela(cliente, fazendaId),
    detalhesDeLote: (fazendaId) => lerDetalhesDaTela(cliente, fazendaId),
    encerrados: (fazendaId) => lerEncerradosDaTela(cliente, fazendaId),
    cadastroEmMassa: (fazendaId) => lerCadastroDaTela(cliente, fazendaId),
    historicos: (fazendaId) => lerHistoricosDaTela(cliente, fazendaId),
    comprasEVendas: (fazendaId) => lerComprasDaTela(cliente, fazendaId),
    projecao: async (fazendaId) => {
      const projetada = await lerProjecaoDaPagina(cliente, fazendaId, relogio);
      return projetada.ok ? sucesso(comoTela(projetada.valor)) : projetada;
    },
  };
}
