import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { ResumoDasDespesas, semComprovante, TabelaDasDespesas } from '../componentes/DespesasDoMes.tsx';
import { GavetaDeDespesa } from '../componentes/GavetaDeDespesa.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { DespesasDoMes, LancamentoDeDespesa } from '../tipos.ts';

export const prancheta = 'T-108' as const;

function FaixaDoPrazo(props: { readonly despesas: DespesasDoMes; readonly aoGerarRelatorio: () => void }) {
  const { despesas } = props;
  return (
    <div className="flex flex-wrap items-center gap-3 border-l-3 border-status-info bg-status-info-soft p-3 text-sm">
      <span className="grow">
        Envie até {despesas.prazoDeEnvio} para {despesas.aprovador} aprovar. Mês anterior: {despesas.mesAnterior}.
      </span>
      <Botao variante="secundario" onClick={props.aoGerarRelatorio}>
        Relatório de reembolso (PDF)
      </Botao>
    </div>
  );
}

function CorpoDasDespesas({ despesas }: { readonly despesas: DespesasDoMes }) {
  const [lancamentos, setLancamentos] = useState<ReadonlyArray<LancamentoDeDespesa>>(despesas.lancamentos);
  const [gaveta, setGaveta] = useState<'fechada' | 'aberta'>('fechada');
  const [aviso, setAviso] = useState<string | null>(null);
  const faltam = semComprovante(lancamentos);
  const visitas = [...new Set(lancamentos.map((lancamento) => lancamento.visita))];
  return (
    <>
      <FaixaDoPrazo
        despesas={despesas}
        aoGerarRelatorio={() => {
          setAviso('O relatório de reembolso em PDF não foi gerado.');
        }}
      />
      <div className="flex flex-wrap gap-3">
        <Botao
          variante="secundario"
          onClick={() => {
            setGaveta('aberta');
          }}
        >
          Lançar despesa
        </Botao>
        <Botao
          disabled={faltam > 0}
          onClick={() => {
            setAviso('O mês não foi enviado para aprovação.');
          }}
        >
          {faltam > 0 ? `Anexe ${String(faltam)} foto(s) para enviar` : 'Enviar para aprovação'}
        </Botao>
      </div>
      <AvisoDeExemplo mensagem={aviso} />
      <ResumoDasDespesas lancamentos={lancamentos} valorPorKm={despesas.valorPorKm} />
      <TabelaDasDespesas lancamentos={lancamentos} mes={despesas.mes} />
      <p className="text-[13px] text-muted-foreground">
        Depois de enviado, o mês fica travado. Se o gestor devolver, você vê o motivo aqui e pode corrigir.
      </p>
      {gaveta === 'aberta' ? (
        <GavetaDeDespesa
          visitas={visitas}
          aoFechar={() => {
            setGaveta('fechada');
          }}
          aoSalvar={(novo) => {
            setLancamentos((atual) => [novo, ...atual]);
            setGaveta('fechada');
            setAviso('A despesa só aparece nesta tela.');
          }}
        />
      ) : null}
    </>
  );
}

export function TelaDespesas() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerDespesas}
      sobretitulo="Planejamento e apoio"
      titulo="Despesas e km"
      descricao="Cada despesa e cada km ficam ligados à visita e ao cliente."
    >
      {(despesas) => <CorpoDasDespesas despesas={despesas} />}
    </TelaDeExemplo>
  );
}
