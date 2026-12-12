import type { DadosDaImportacaoDaTelaDeCadastro, PoligonoDaTelaDeCadastro } from '@central/aplicacao';
import type { GeometriaDoPasto } from '@central/contratos';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { pastoExistente } from '../componentes/importacaoDePastos.ts';

export type EstruturaParaImportarPastos = {
  readonly retiros: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly pastos: ReadonlyArray<{ readonly id: string; readonly nome: string; readonly retiroId: string }>;
};

export type Importacao = {
  readonly conteudo: DadosDaImportacaoDaTelaDeCadastro;
  readonly geometrias: ReadonlyMap<string, GeometriaDoPasto>;
};

type ResultadoDaGravacao = { readonly criados: number; readonly pulados: number; readonly parou: boolean };

type DependenciasDaGravacao = {
  readonly enviarPasto: ReturnType<typeof useCasosDeUso>['gestao']['enviarPasto'];
  readonly guardarGeometria: ReturnType<typeof useCasosDeUso>['gestao']['guardarGeometria'];
  readonly novoId: ReturnType<typeof useCasosDeUso>['gestao']['novoId'];
};

type PedidoDeGravacao = DependenciasDaGravacao & {
  readonly fazendaId: string;
  readonly estrutura: EstruturaParaImportarPastos;
  readonly importacao: Importacao;
  readonly escolhidos: ReadonlyArray<PoligonoDaTelaDeCadastro>;
};

export async function gravarPoligonos(pedido: PedidoDeGravacao): Promise<ResultadoDaGravacao> {
  const { enviarPasto, guardarGeometria, novoId, fazendaId, estrutura, importacao, escolhidos } = pedido;
  if (enviarPasto === undefined || guardarGeometria === undefined) {
    return { criados: 0, pulados: 0, parou: true };
  }
  let criados = 0;
  let pulados = 0;
  for (const poligono of escolhidos) {
    if (poligono.retiroId === null) continue;
    if (pastoExistente(estrutura.pastos, poligono.nome, poligono.retiroId) !== null) {
      pulados += 1;
      continue;
    }
    const pastoId = novoId();
    const criado = await enviarPasto({
      chave: novoId(),
      id: pastoId,
      comando: {
        fazendaId,
        retiroId: poligono.retiroId,
        nome: poligono.nome,
        areaHa: poligono.areaHa,
        areaCalculadaHa: poligono.areaHa,
        valeACalculada: true,
        pastoId: null,
        modo: 'cadastrar',
      },
    });
    const geometria = importacao.geometrias.get(poligono.id);
    const gravado =
      criado.ok && geometria !== undefined
        ? await guardarGeometria({ chave: novoId(), id: pastoId, comando: { fazendaId, pastoId, geometria } })
        : criado;
    if (!gravado.ok) return { criados, pulados, parou: true };
    criados += 1;
  }
  return { criados, pulados, parou: false };
}
