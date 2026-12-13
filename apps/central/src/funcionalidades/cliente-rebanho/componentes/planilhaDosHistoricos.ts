import type { EventoDoRebanhoDaTelaDeRebanho, MesDoHistoricoDaTelaDeRebanho } from '@central/aplicacao';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';
import { PALAVRA_DA_SITUACAO, TIPO_DO_EVENTO } from './rotulosDoRebanho.ts';

export const NOME_DA_PLANILHA_DOS_HISTORICOS = 'historicos-do-rebanho.xlsx';

export function abasDaPlanilhaDosHistoricos(
  meses: readonly MesDoHistoricoDaTelaDeRebanho[],
  eventos: readonly EventoDoRebanhoDaTelaDeRebanho[],
): ReadonlyArray<AbaDaPlanilha> {
  const linhas = meses.flatMap((mes) =>
    eventos
      .filter((evento) => evento.mes === mes.id)
      .map((evento) => [
        mes.rotulo,
        evento.dia,
        TIPO_DO_EVENTO[evento.tipo],
        evento.lote,
        evento.detalhe,
        evento.quantidade,
        evento.pasto,
        evento.registradoPor,
        PALAVRA_DA_SITUACAO[evento.envio],
      ]),
  );
  return [
    {
      nome: 'Eventos',
      colunas: [
        { titulo: 'Mês', largura: 16 },
        { titulo: 'Dia', largura: 10 },
        { titulo: 'Tipo', largura: 14 },
        { titulo: 'Lote', largura: 18 },
        { titulo: 'Detalhe', largura: 32 },
        { titulo: 'Qtd', largura: 8 },
        { titulo: 'Pasto', largura: 18 },
        { titulo: 'Registrado por', largura: 20 },
        { titulo: 'Envio', largura: 18 },
      ],
      linhas,
    },
  ];
}
