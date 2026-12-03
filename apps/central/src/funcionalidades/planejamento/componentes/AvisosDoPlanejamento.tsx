import type { AvisoDoPlanejamentoForrageiro, PlanejamentoForrageiroConsultado } from '@central/aplicacao';
import { TriangleAlert } from 'lucide-react';
import { inteiro } from '../exibicao.ts';

function cabecas(quantidade: number): string {
  return `${inteiro(quantidade)} ${quantidade === 1 ? 'cabeça fica' : 'cabeças ficam'}`;
}

function textoDoAviso(aviso: AvisoDoPlanejamentoForrageiro, nomeDoLote: (loteId: string) => string): string {
  switch (aviso.codigo) {
    case 'pasto_sem_parametros':
      return `Um pasto está sem parâmetros: ${cabecas(aviso.cabecas)} sem a oferta desse pasto até completar o cadastro.`;
    case 'lote_em_pasto_desconhecido':
      return `${nomeDoLote(aviso.loteId)} está num pasto que não está cadastrado: confira o local do lote.`;
    case 'lote_sem_peso':
      return `${nomeDoLote(aviso.loteId)} está sem peso: ${cabecas(aviso.cabecas)} com o peso de referência da categoria.`;
    case 'categoria_a_revisar':
      return `${nomeDoLote(aviso.loteId)} tem categoria a revisar: ${cabecas(aviso.cabecas)} fora da demanda.`;
  }
}

export function AvisosDoPlanejamento({ planejamento }: { readonly planejamento: PlanejamentoForrageiroConsultado }) {
  const nomeDoLote = (loteId: string) => planejamento.lotes.find((lote) => lote.loteId === loteId)?.nome ?? loteId;
  const avisos = [...new Set(planejamento.avisos.map((aviso) => textoDoAviso(aviso, nomeDoLote)))];
  if (avisos.length === 0) return null;
  return (
    <section
      aria-labelledby="avisos-do-planejamento"
      className="flex flex-col gap-1.5 border-l-3 border-status-warning bg-status-warning-soft px-4 py-3"
    >
      <h3
        id="avisos-do-planejamento"
        className="flex items-center gap-1.5 text-sm leading-5 font-semibold text-status-warning"
      >
        <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
        {avisos.length === 1 ? '1 aviso na conta' : `${inteiro(avisos.length)} avisos na conta`}
      </h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] leading-[18px] text-foreground">
        {avisos.map((aviso) => (
          <li key={aviso}>{aviso}</li>
        ))}
      </ul>
    </section>
  );
}
