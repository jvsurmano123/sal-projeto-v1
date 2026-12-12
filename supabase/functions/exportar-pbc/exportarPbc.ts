import { esquemaDoPedidoDoPbcEmPdf, type PbcEmPdf, type PedidoDoPbcEmPdf } from '@central/contratos';
import { autorizar, autorizarNotaDoPbc, falha, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import { paraBase64 } from '../_compartilhado/bytes.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { DadosDoPbcDaTelaDeVisao } from '@central/aplicacao';
import type { ConteudoDoPbcEmPdf, ServidorDoPbcEmPdf } from '../_compartilhado/pbc.ts';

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

type DadosDoPbc = DadosDoPbcDaTelaDeVisao;

function numerosNoAlcance(numeros: DadosDoPbc['blocos'][number]['numeros'], alcance: Alcance) {
  return numeros.flatMap((numero) => {
    if (alcance.reais || numero.emReais === 'nao') return [numero];
    return numero.semReais === null ? [] : [numero.semReais];
  });
}

function montarConteudo(pbc: DadosDoPbc, alcance: Alcance, geradoEm: Date): ConteudoDoPbcEmPdf {
  return {
    fazenda: pbc.fazenda,
    cliente: pbc.cliente,
    consultora: pbc.consultora,
    periodo: pbc.periodo,
    geradoEm,
    indiceDeExecucao: alcance.internas ? pbc.indiceDeExecucao : null,
    antesEDepois: pbc.antesEDepois,
    blocos: pbc.blocos.map((bloco) => ({
      titulo: bloco.titulo,
      numeros: numerosNoAlcance(bloco.numeros, alcance).map(({ rotulo, valor, unidade, detalhe }) => ({
        rotulo,
        valor,
        unidade,
        detalhe,
      })),
    })),
    notas: pbc.notas.filter((nota) => alcance.internas || nota.visibilidade === 'publica'),
    visoesInternas: alcance.internas ? pbc.visoesInternas.map(({ rotulo, valor }) => ({ rotulo, valor })) : [],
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
      const lido = await servidor.lerPbc(pedido.fazendaId, token);
      if (!lido.ok) return falha(falhaDoCasoDeUso(lido.erro));
      const geradoEm = servidor.agora();
      const alcance = alcanceDoPedido(autor, pedido);
      const pdf = await servidor.gerarPdf(montarConteudo(lido.valor, alcance, geradoEm));
      log
        .com({ fazendaId: pedido.fazendaId })
        .informar(`PBC exportado na visão ${alcance.internas ? 'equipe' : 'cliente'}`);
      return sucesso({ nome: nomeDoArquivo(lido.valor.fazenda, geradoEm), pdfEmBase64: paraBase64(pdf) });
    },
  };
}
