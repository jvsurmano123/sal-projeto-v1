import { esquemaDaEntregaDaVisita } from '@central/contratos';
import type { EntregaDaVisita } from '@central/dominio';
import type { LinhasDasEntregas } from '../fazendaDoDono/entregasDaFazenda.ts';
import { diaCurto, diaNoFuso, horaNoFuso } from '../fazendaDoDono/formatos.ts';

type LinhasDasVersoes = Pick<LinhasDasEntregas, 'entregas' | 'versoes' | 'documentos'>;

export function ultimasEntregasDasVisitas(linhas: LinhasDasVersoes): ReadonlyMap<string, EntregaDaVisita> {
  const documentos = new Map(linhas.documentos.map((documento) => [documento.id, documento]));
  const versoes = new Map(linhas.versoes.map((versao) => [versao.id, versao]));
  const entregas = linhas.entregas.flatMap((linha) => {
    const versao = versoes.get(linha.documento_versao_id);
    const lida = esquemaDaEntregaDaVisita.safeParse({
      entregaId: linha.id,
      visitaId: documentos.get(versao?.documento_id ?? '')?.visita_id,
      versao: versao?.numero,
      entregueEm: linha.entregue_em,
      caminho: linha.arquivo_caminho,
      relatorio: linha.relatorio ?? null,
    });
    return lida.success ? [lida.data] : [];
  });
  return new Map(entregas.toSorted((uma, outra) => uma.versao - outra.versao).map((lida) => [lida.visitaId, lida]));
}

export function textoDaEntrega(
  { entregueEm, versao }: Pick<EntregaDaVisita, 'entregueEm' | 'versao'>,
  fuso: string,
): string {
  const dia = diaCurto(diaNoFuso(entregueEm, fuso));
  return `Entregue em ${dia} às ${horaNoFuso(entregueEm, fuso)} · versão ${String(versao)}`;
}
