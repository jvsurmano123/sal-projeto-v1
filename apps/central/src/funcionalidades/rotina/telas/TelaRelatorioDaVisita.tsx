import { RESPOSTAS_DO_ROTEIRO, type Visita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, diaEHora, TextoLongo, useEnvio, Vazio } from '../../comum';
import { EntregaDoRelatorio } from '../componentes/EntregaDoRelatorio.tsx';
import { MolduraDaVisita } from './TelaVisita.tsx';

export const prancheta = 'T-105' as const;

const ROTULO = { ok: '✓ Ok', atencao: '! Atenção', problema: '✕ Problema' } as const;
const COR = { ok: 'text-status-ok', atencao: 'text-status-warning', problema: 'text-status-danger' } as const;
const LINHAS_DO_TEXTO = 14;

function ResumoDoRoteiro({ visita }: { readonly visita: Visita }) {
  return (
    <section className="flex flex-col gap-2 p-4">
      <h2 className="font-body text-titulo-3 font-semibold">Roteiro · {visita.roteiro.length} itens</h2>
      {RESPOSTAS_DO_ROTEIRO.map((resposta) => {
        const itens = visita.roteiro.filter((item) => item.resposta === resposta);
        return (
          <p key={resposta} className="flex gap-6 text-sm leading-5">
            <span className={`w-28 shrink-0 font-semibold tabular-nums ${COR[resposta]}`}>
              {ROTULO[resposta]} · {itens.length}
            </span>
            <span className="min-w-0">{itens.map(({ item }) => item).join(' · ')}</span>
          </p>
        );
      })}
    </section>
  );
}

function DadosDaVisita({ visita }: { readonly visita: Visita }) {
  const km = visita.kmInicial !== null && visita.kmFinal !== null ? visita.kmFinal - visita.kmInicial : null;
  const linhas: ReadonlyArray<readonly [string, string]> = [
    ['Checklist do roteiro', `${String(visita.roteiro.length)} itens`],
    ...(km === null ? [] : [['Km na visita', `${km.toLocaleString('pt-BR')} km`] as const]),
    ...(visita.checkoutEm === null ? [] : [['Check-out', diaEHora(visita.checkoutEm)] as const]),
  ];
  return (
    <section className="flex flex-col border border-border bg-card">
      <h2 className="border-b border-border p-4 font-body text-titulo-3 font-semibold">Dados da visita</h2>
      <dl>
        {linhas.map(([rotulo, valor]) => (
          <div
            key={rotulo}
            className="flex items-center justify-between border-b border-border px-4 py-2.5 last:border-b-0"
          >
            <dt className="text-sm">{rotulo}</dt>
            <dd className="text-sm font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function EditorDoRelatorio({ visita, aoGravar }: { readonly visita: Visita; readonly aoGravar: () => void }) {
  const { gestao } = useCasosDeUso();
  const [relatorio, setRelatorio] = useState(visita.relatorio);
  const { situacao, enviar } = useEnvio(aoGravar);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col border border-border bg-card">
        <ResumoDoRoteiro visita={visita} />
        <section className="flex flex-col gap-3 border-t border-border p-4">
          <h2 className="font-body text-titulo-3 font-semibold">Resumo e recomendações</h2>
          <TextoLongo rotulo="Texto do relatório" valor={relatorio} linhas={LINHAS_DO_TEXTO} aoMudar={setRelatorio} />
          <AvisoDoEnvio situacao={situacao} />
          <Botao
            className="self-start"
            disabled={relatorio === visita.relatorio}
            carregando={situacao.tipo === 'enviando'}
            onClick={() => {
              enviar(gestao.enviarVisita, { id: visita.id, comando: { tipo: 'salvar_relatorio', relatorio } });
            }}
          >
            Salvar relatório
          </Botao>
          <p className="text-sm text-muted-foreground">O rascunho por IA ainda não está ligado.</p>
          <EntregaDoRelatorio visita={visita} salvo={relatorio === visita.relatorio ? 'sim' : 'nao'} />
        </section>
      </div>
      <DadosDaVisita visita={visita} />
    </div>
  );
}

export function TelaRelatorioDaVisita() {
  return (
    <MolduraDaVisita titulo="Relatório de visita" contexto="relatorio">
      {(visita, aoGravar) =>
        visita.situacao === 'concluida' ? (
          <EditorDoRelatorio visita={visita} aoGravar={aoGravar} />
        ) : (
          <Vazio titulo="Ainda não há relatório">Ele abre depois do check-out da visita.</Vazio>
        )
      }
    </MolduraDaVisita>
  );
}
