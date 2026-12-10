import type { PedidoDeRelatorio, RelatorioDoHistoricoNaResposta } from '@central/contratos';
import { esquemaDoPedidoDeRelatorio } from '@central/contratos';
import { autorizar, falha, sucesso } from '@central/dominio';
import { paraBase64 } from '../_compartilhado/bytes.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDosRelatorios } from '../_compartilhado/relatoriosDoHistorico.ts';

export function definirExportarRelatorio(
  servidor: ServidorDosRelatorios,
): DefinicaoDaFuncao<PedidoDeRelatorio, RelatorioDoHistoricoNaResposta> {
  return {
    nome: 'exportar-relatorio',
    entrada: esquemaDoPedidoDeRelatorio,
    executar: async (pedido, { usuario, token, log }) => {
      if (token === undefined) return falha(falhaDoCasoDeUso({ codigo: 'sem_vinculo_com_a_fazenda' }));
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const autorizado = autorizar(autor, { tipo: 'ver_a_fazenda' }, { id: pedido.fazendaId });
      if (!autorizado.ok) return falha(falhaDoCasoDeUso(autorizado.erro));
      const gerado = await servidor.gerarRelatorio(pedido, token);
      if (!gerado.ok) return falha(falhaDoCasoDeUso(gerado.erro));
      log
        .com({ fazendaId: pedido.fazendaId })
        .informar(`${pedido.saida} exportado com ${String(gerado.valor.linhas)} linhas`);
      return sucesso({
        nome: `historico-${pedido.saida}-${pedido.inicio}-a-${pedido.fim}.pdf`,
        pdfEmBase64: paraBase64(gerado.valor.pdf),
        linhas: gerado.valor.linhas,
      });
    },
  };
}
