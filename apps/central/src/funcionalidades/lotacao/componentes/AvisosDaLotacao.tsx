import type { LotacaoConsultada } from '@central/aplicacao';
import { TriangleAlert } from 'lucide-react';
import { plural } from '../exibicao.ts';

function textosDosAvisos(lotacao: LotacaoConsultada): ReadonlyArray<string> {
  const nomeDo = (pastoId: string) => lotacao.pastos.find((pasto) => pasto.pastoId === pastoId)?.nome ?? pastoId;
  const daConsulta = lotacao.avisos.map((aviso) => {
    switch (aviso.codigo) {
      case 'pasto_sem_parametros':
        return `${nomeDo(aviso.pastoId)} está a revisar (sem parâmetros): ${plural(aviso.cabecas, 'cabeça fica', 'cabeças ficam')} fora da conta até completar o cadastro do pasto.`;
      case 'lote_em_pasto_desconhecido':
        return `O lote ${aviso.loteId} está num pasto que não está cadastrado (${aviso.pastoId}): ${plural(aviso.cabecas, 'cabeça fica', 'cabeças ficam')} fora da carga.`;
      case 'lote_sem_peso':
        return `O lote ${aviso.loteId} está sem peso e com categoria a revisar: ${plural(aviso.cabecas, 'cabeça fica', 'cabeças ficam')} fora da carga.`;
    }
  });
  const vedados = lotacao.fazenda.ok
    ? lotacao.fazenda.valor.avisos.map(
        (aviso) =>
          `${plural(aviso.cabecas, 'cabeça está', 'cabeças estão')} em pasto vedado: tire o gado ou encerre a vedação.`,
      )
    : [];
  return [...daConsulta, ...vedados];
}

export function AvisosDaLotacao({ lotacao }: { readonly lotacao: LotacaoConsultada }) {
  const avisos = textosDosAvisos(lotacao);
  if (avisos.length === 0) return null;
  return (
    <section
      aria-labelledby="avisos-da-lotacao"
      className="flex flex-col gap-1.5 border-l-3 border-status-warning bg-status-warning-soft px-4 py-3"
    >
      <h3
        id="avisos-da-lotacao"
        className="flex items-center gap-1.5 text-sm leading-5 font-semibold text-status-warning"
      >
        <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
        {plural(avisos.length, 'aviso', 'avisos')} na conta da lotação
      </h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] leading-[18px] text-foreground">
        {avisos.map((aviso) => (
          <li key={aviso}>{aviso}</li>
        ))}
      </ul>
    </section>
  );
}
