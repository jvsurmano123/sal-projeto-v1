import { Abas } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { AvisoDoEnvio, ConteudoDaLeitura, Vazio, useEnvio, useIndisponivel } from '../../comum';
import { AvisoNadaGravado, useNadaGravado } from '../componentes/AvisoNadaGravado.tsx';
import { DetalheDaEntrega, type DecisaoDaEntrega } from '../componentes/DetalheDaEntrega.tsx';
import { PainelDeDespesas } from '../componentes/PainelDeDespesas.tsx';
import { TopoDaTela } from '../componentes/TopoDaTela.tsx';
import { topoDaLeitura } from '../componentes/topoDaLeitura.ts';
import type { AprovacoesDeExemplo } from '../tiposDasAprovacoes.ts';
import { useLeituraDaGestao } from '../componentes/useLeituraDaGestao.ts';

export const prancheta = 'T-303' as const;

type DecisaoTomada = {
  readonly id: string;
  readonly decisao: DecisaoDaEntrega;
  readonly comentario: string;
  readonly titulo: string;
};

type Decidir = (decisao: DecisaoTomada) => void;

function PainelDasEntregas(props: { readonly aprovacoes: AprovacoesDeExemplo; readonly aoDecidir: Decidir }) {
  const [decididas, setDecididas] = useState<ReadonlyArray<string>>([]);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const pendentes = props.aprovacoes.entregas.filter(({ id }) => !decididas.includes(id));
  const aberta = pendentes.find(({ id }) => id === escolhida) ?? pendentes[0];
  if (aberta === undefined) {
    return (
      <Vazio titulo="Nenhuma entrega aguardando">
        Quando um consultor marcado enviar uma entrega, ela aparece aqui.
      </Vazio>
    );
  }
  return (
    <div className="grid gap-4 pt-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-6">
      <ul aria-label="Aguardando você · mais antigas primeiro" className="flex flex-col border border-border bg-card">
        <li className="bg-secondary px-4 py-3 text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Aguardando você · mais antigas primeiro
        </li>
        {pendentes.map((entrega) => (
          <li key={entrega.id} className="border-t border-border">
            <button
              type="button"
              aria-current={entrega.id === aberta.id ? 'true' : undefined}
              onClick={() => {
                setEscolhida(entrega.id);
              }}
              className={`flex w-full flex-col gap-1 px-4 py-3.5 text-left hover:bg-secondary ${entrega.id === aberta.id ? 'border-l-3 border-primary bg-background pl-3.25' : ''}`}
            >
              <span
                className={`flex justify-between gap-2 text-sm ${entrega.id === aberta.id ? 'font-semibold' : 'font-medium'}`}
              >
                {entrega.titulo}
                <span
                  className={`text-xs ${entrega.id === aberta.id ? 'font-semibold text-status-warning' : 'text-muted-foreground'}`}
                >
                  {entrega.quando}
                </span>
              </span>
              <span className="text-[13px] text-muted-foreground">{entrega.detalhe}</span>
            </button>
          </li>
        ))}
      </ul>
      <DetalheDaEntrega
        key={aberta.id}
        entrega={aberta}
        aoDecidir={(decisao: DecisaoDaEntrega, comentario: string) => {
          setDecididas((atuais) => [...atuais, aberta.id]);
          props.aoDecidir({ id: aberta.id, decisao, comentario, titulo: aberta.titulo });
        }}
      />
    </div>
  );
}

function PainelDasDespesas(props: {
  readonly aprovacoes: AprovacoesDeExemplo;
  readonly aoDecidir: (resumo: string) => void;
}) {
  if (props.aprovacoes.despesas.length === 0) {
    return (
      <Vazio titulo="Nenhuma despesa para aprovar">
        Km e despesas do mês aparecem aqui quando os consultores lançarem. Por enquanto, sem base.
      </Vazio>
    );
  }
  return (
    <div className="flex flex-col gap-4 pt-4">
      {props.aprovacoes.despesas.map((despesa) => (
        <PainelDeDespesas key={despesa.id} despesa={despesa} aoDecidir={props.aoDecidir} />
      ))}
    </div>
  );
}

function useDecisao(aprovacoes: AprovacoesDeExemplo, aoGravar: () => void) {
  const { gestao } = useCasosDeUso();
  const aviso = useNadaGravado();
  const despesas = useIndisponivel(
    'A decisão de despesas e km e o relatório de reembolso ainda não estão disponíveis. Nada é simulado.',
  );
  const { situacao, enviar } = useEnvio(aoGravar);
  const decidir: Decidir = ({ id, decisao, comentario, titulo }) => {
    if (aprovacoes.origem === 'exemplo') {
      aviso.registrar(`${decisao === 'aprovada' ? 'Aprovada' : 'Devolvida com comentário'}: ${titulo}`);
      return;
    }
    if (decisao === 'aprovada') {
      enviar(gestao.enviarAprovacao, { id, comando: { tipo: 'aprovar' } });
      return;
    }
    enviar(gestao.enviarAprovacao, { id, comando: { tipo: 'rejeitar', motivo: comentario } });
  };
  return { aviso, despesas, situacao, decidir };
}

function ConteudoDasAprovacoes(props: { readonly aprovacoes: AprovacoesDeExemplo; readonly aoGravar: () => void }) {
  const { aprovacoes } = props;
  const [aba, setAba] = useState('entregas');
  const { aviso, despesas, situacao, decidir } = useDecisao(aprovacoes, props.aoGravar);
  const abas = [
    { id: 'entregas', rotulo: `Entregas (${String(aprovacoes.entregas.length)})` },
    { id: 'despesas', rotulo: `Despesas e km (${String(aprovacoes.despesas.length)})` },
  ];
  return (
    <>
      <AvisoNadaGravado acao={aviso.acao} />
      {despesas.aviso}
      <AvisoDoEnvio situacao={situacao} />
      <Abas rotulo="Tipo de aprovação" abas={abas} ativa={aba} aoMudar={setAba}>
        {aba === 'entregas' ? (
          <PainelDasEntregas aprovacoes={aprovacoes} aoDecidir={decidir} />
        ) : (
          <PainelDasDespesas
            aprovacoes={aprovacoes}
            aoDecidir={() => {
              despesas.tentar();
            }}
          />
        )}
      </Abas>
    </>
  );
}

export function TelaAprovacoes() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeituraDaGestao(exemplos.gestao.lerAprovacoes);
  const topo = topoDaLeitura(
    leitura.situacao,
    ({ entregas, despesas }) => ` · ${String(entregas.length + despesas.length)} aguardando`,
  );
  return (
    <MolduraDaPagina>
      <TopoDaTela sobretitulo={topo.sobretitulo} origem={topo.origem} titulo="Aprovações" />
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo as aprovações…">
        {(aprovacoes) => <ConteudoDasAprovacoes aprovacoes={aprovacoes} aoGravar={leitura.atualizar} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
