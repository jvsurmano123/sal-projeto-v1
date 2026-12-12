import { esquemaDoPedidoDoPbcEmPdf, type PbcEmPdf, type PedidoDoPbcEmPdf } from '@central/contratos';
import { autorizar, autorizarNotaDoPbc, falha, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { paraBase64 } from '../_compartilhado/bytes.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type {
  CabecalhoDoPbcEmPdf,
  ConteudoDoPbcEmPdf,
  NotaDoPbcLida,
  ServidorDoPbcEmPdf,
} from '../_compartilhado/pbc.ts';

type Alcance = { readonly internas: boolean; readonly reais: boolean };

function alcanceDoPedido(autor: UsuarioParaAutorizar, pedido: PedidoDoPbcEmPdf): Alcance {
  const pediuEquipe = pedido.visao === 'equipe';
  return {
    internas: pediuEquipe && autorizarNotaDoPbc(autor, pedido.fazendaId).ok,
    reais: pediuEquipe && autorizar(autor, { tipo: 'ver_valores_em_reais' }, { id: pedido.fazendaId }).ok,
  };
}

function nomeDoArquivo(fazenda: string, geradoEm: Date): string {
  const base = fazenda
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `pbc-${base === '' ? 'fazenda' : base}-${geradoEm.toISOString().slice(0, 10)}.pdf`;
}

function visoesInternas(cabecalho: CabecalhoDoPbcEmPdf): ConteudoDoPbcEmPdf['visoesInternas'] {
  return [
    {
      rotulo: 'Alertas internos abertos',
      valor: cabecalho.alertasCriticos === 0 ? 'nenhum crítico' : `${String(cabecalho.alertasCriticos)} críticos`,
    },
  ];
}

function montarConteudo(entrada: {
  readonly pedido: PedidoDoPbcEmPdf;
  readonly alcance: Alcance;
  readonly cabecalho: CabecalhoDoPbcEmPdf;
  readonly notas: ReadonlyArray<NotaDoPbcLida>;
  readonly geradoEm: Date;
}): ConteudoDoPbcEmPdf {
  const { pedido, alcance, cabecalho } = entrada;
  return {
    fazenda: cabecalho.fazenda,
    cliente: cabecalho.cliente,
    consultora: cabecalho.consultora,
    periodo: pedido.pbc.periodo,
    geradoEm: entrada.geradoEm,
    indiceDeExecucao: alcance.internas ? pedido.pbc.indiceDeExecucao : null,
    antesEDepois: pedido.pbc.antesEDepois,
    blocos: pedido.pbc.blocos.map((bloco) => ({
      titulo: bloco.titulo,
      numeros: bloco.numeros
        .filter((numero) => alcance.reais || numero.emReais === 'nao')
        .map(({ rotulo, valor, unidade, detalhe }) => ({ rotulo, valor, unidade, detalhe })),
    })),
    notas: entrada.notas.filter((nota) => alcance.internas || nota.visibilidade === 'publica'),
    visoesInternas: alcance.internas ? visoesInternas(cabecalho) : [],
  };
}

export function definirExportarPbc(servidor: ServidorDoPbcEmPdf): DefinicaoDaFuncao<PedidoDoPbcEmPdf, PbcEmPdf> {
  return {
    nome: 'exportar-pbc',
    entrada: esquemaDoPedidoDoPbcEmPdf,
    executar: async (pedido, { usuario, token, log }) => {
      if (token === undefined) return falha(falhaDoCasoDeUso({ codigo: 'sem_vinculo_com_a_fazenda' }));
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const autorizado = autorizar(autor, { tipo: 'ver_a_fazenda' }, { id: pedido.fazendaId });
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const [cabecalho, notas] = await Promise.all([
        servidor.lerCabecalho(pedido.fazendaId, token),
        servidor.lerNotas(pedido.fazendaId, token),
      ]);
      if (!cabecalho.ok) return falha(falhaDoCasoDeUso(cabecalho.erro));
      if (!notas.ok) return falha(falhaDoCasoDeUso(notas.erro));
      const geradoEm = servidor.agora();
      const alcance = alcanceDoPedido(autor, pedido);
      const pdf = await servidor.gerarPdf(
        montarConteudo({ pedido, alcance, cabecalho: cabecalho.valor, notas: notas.valor, geradoEm }),
      );
      log
        .com({ fazendaId: pedido.fazendaId })
        .informar(`PBC exportado na visão ${alcance.internas ? 'equipe' : 'cliente'}`);
      return sucesso({ nome: nomeDoArquivo(cabecalho.valor.fazenda, geradoEm), pdfEmBase64: paraBase64(pdf) });
    },
  };
}
