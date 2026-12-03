import { RESPOSTAS_DO_ROTEIRO, type Visita } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDoEnvio, Cartao, diaEHora, TextoLongo, useEnvio, Vazio } from '../../comum';
import { MolduraDaVisita } from './TelaVisita.tsx';

export const prancheta = 'T-105' as const;

const ROTULO = { ok: 'Ok', atencao: 'Atenção', problema: 'Problema' } as const;
const LINHAS_DO_TEXTO = 14;

function ResumoDoRoteiro({ visita }: { readonly visita: Visita }) {
  return (
    <Cartao titulo={`Roteiro · ${String(visita.roteiro.length)} itens`}>
      {RESPOSTAS_DO_ROTEIRO.map((resposta) => {
        const itens = visita.roteiro.filter((item) => item.resposta === resposta);
        return (
          <p key={resposta} className="text-sm">
            <span className="font-semibold">
              {ROTULO[resposta]} · {itens.length}
            </span>{' '}
            {itens.map(({ item }) => item).join(' · ')}
          </p>
        );
      })}
      <p className="text-sm text-muted-foreground">
        {visita.checkoutEm === null ? null : `Check-out em ${diaEHora(visita.checkoutEm)}`}
      </p>
    </Cartao>
  );
}

function EditorDoRelatorio({ visita, aoGravar }: { readonly visita: Visita; readonly aoGravar: () => void }) {
  const { gestao } = useCasosDeUso();
  const [relatorio, setRelatorio] = useState(visita.relatorio);
  const { situacao, enviar } = useEnvio(aoGravar);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
      <Cartao titulo="Resumo e recomendações">
        <TextoLongo rotulo="Texto do relatório" valor={relatorio} linhas={LINHAS_DO_TEXTO} aoMudar={setRelatorio} />
        <AvisoDoEnvio situacao={situacao} />
        <Botao
          disabled={relatorio === visita.relatorio}
          carregando={situacao.tipo === 'enviando'}
          onClick={() => {
            enviar(gestao.enviarVisita, { id: visita.id, comando: { tipo: 'salvar_relatorio', relatorio } });
          }}
        >
          Salvar relatório
        </Botao>
        <p className="text-sm text-muted-foreground">
          O rascunho por IA e a entrega ao cliente em PDF ainda não estão ligados.
        </p>
      </Cartao>
      <ResumoDoRoteiro visita={visita} />
    </div>
  );
}

export function TelaRelatorioDaVisita() {
  return (
    <MolduraDaVisita titulo="Relatório de visita">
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
