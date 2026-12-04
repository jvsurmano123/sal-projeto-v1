import type {
  DadosDoCadastroEmMassaDaTelaDeRebanho,
  DadosDosEncerradosDaTelaDeRebanho,
  LoteEncerradoDaTelaDeRebanho,
} from '@central/aplicacao';
import {
  formatarData,
  linhasDoLote,
  type LinhaDaCategoriaAnimal,
  type LinhaDoEventoDaPagina,
  type LinhaDoLoteDaPagina,
  type LinhaDoLoteParaCadastro,
  type LinhaDoPastoDaPagina,
} from './linhas.ts';
import { lerNumero, lerRegistro, lerTexto } from './payloadDoEvento.ts';

function encerramentoDoLote(
  lote: LinhaDoLoteDaPagina,
  eventos: ReadonlyArray<LinhaDoEventoDaPagina>,
): { readonly dia: string; readonly motivo: string; readonly zerados: number } | undefined {
  const evento = linhasDoLote(eventos, lote.id, 'loteId')
    .filter((candidato) => candidato.tipo === 'lote_encerrado')
    .sort((a, b) => b.dia_fato.localeCompare(a.dia_fato))[0];
  if (evento === undefined) return undefined;
  const payload = lerRegistro(evento.payload);
  return {
    dia: evento.dia_fato,
    motivo: lerTexto(payload?.['motivo']) ?? '—',
    zerados: lerNumero(payload?.['zerados']) ?? lerNumero(payload?.['cabecas']) ?? 0,
  };
}

export function mapearEncerrados(
  lotes: ReadonlyArray<LinhaDoLoteDaPagina>,
  pastos: ReadonlyArray<LinhaDoPastoDaPagina>,
  eventos: ReadonlyArray<LinhaDoEventoDaPagina>,
): DadosDosEncerradosDaTelaDeRebanho {
  const mapaDePastos = new Map(pastos.map((pasto) => [pasto.id, pasto]));
  const encerrados: LoteEncerradoDaTelaDeRebanho[] = lotes
    .filter((lote) => lote.situacao === 'encerrado')
    .map((lote) => {
      const encerramento = encerramentoDoLote(lote, eventos);
      const pasto = mapaDePastos.get(lote.local_id);
      return {
        id: lote.codigo,
        nome: lote.nome,
        pasto: pasto?.nome ?? (lote.local_tipo === 'curral' ? 'Curral' : '—'),
        encerradoEm: encerramento === undefined ? '—' : formatarData(encerramento.dia),
        motivo: encerramento?.motivo ?? '—',
        zerados: encerramento?.zerados ?? 0,
        gmdCicloKg: null,
      };
    });
  return { encerrados };
}

export function mapearCadastroEmMassa({
  lotes,
  pastos,
  categorias,
  racas,
  suplementos,
}: {
  readonly lotes: ReadonlyArray<LinhaDoLoteParaCadastro>;
  readonly pastos: ReadonlyArray<LinhaDoPastoDaPagina>;
  readonly categorias: ReadonlyArray<LinhaDaCategoriaAnimal>;
  readonly racas: ReadonlyArray<{ readonly nome: string }>;
  readonly suplementos: ReadonlyArray<{ readonly nome: string }>;
}): DadosDoCadastroEmMassaDaTelaDeRebanho {
  const ativos = lotes.filter((lote) => lote.local_tipo === 'pasto');
  const ocupacao = new Map(ativos.map((lote) => [lote.local_id, `${lote.codigo} · ${lote.nome}`]));
  const publicadas = categorias.filter((categoria) => categoria.padrao_versao?.estado === 'publicada');
  return {
    pastos: pastos.map((pasto) => ({ nome: pasto.nome, ocupadoPor: ocupacao.get(pasto.id) ?? null })),
    nomesEmUso: lotes.map((lote) => ({ nome: lote.nome, lote: lote.codigo })),
    categorias: publicadas.filter((categoria) => categoria.codigo !== 'a_revisar').map((categoria) => categoria.nome),
    sexos: ['Macho', 'Fêmea'],
    racas: racas.map((raca) => raca.nome),
    suplementos: suplementos.map((suplemento) => suplemento.nome),
  };
}
