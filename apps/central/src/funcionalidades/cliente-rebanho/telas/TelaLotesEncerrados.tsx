import type { DadosDosEncerradosDaTelaDeRebanho, LoteEncerradoDaTelaDeRebanho } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, TabelaDeLeitura, useDadosDaTela } from '../../cliente/index.ts';
import { decimal, inteiro } from '../componentes/formatar.ts';
import { useSimulacao } from '../componentes/useSimulacao.tsx';

export const prancheta = 'T-213' as const;

function ConfirmarReabertura(props: {
  readonly lote: LoteEncerradoDaTelaDeRebanho;
  readonly aoCancelar: () => void;
  readonly aoConfirmar: () => void;
}) {
  const { lote } = props;
  const cabecas = inteiro(lote.zerados);
  return (
    <section
      aria-label={`Reabrir o lote ${lote.id}`}
      className="flex flex-col gap-3 border-l-3 border-status-warning bg-card p-4"
    >
      <h3 className="text-sm font-semibold text-foreground">
        Reabrir o lote {lote.id} · {lote.nome}?
      </h3>
      <p className="text-sm leading-5 text-foreground">
        O lote volta para as listas com {cabecas} cabeças, o número que tinha quando foi encerrado. Se esses animais já
        estão em outro lote, eles passam a contar duas vezes no rebanho. Se o pasto {lote.pasto} já tiver outro lote
        ativo, transfira ou encerre aquele antes.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Botao variante="secundario" onClick={props.aoCancelar}>
          Cancelar
        </Botao>
        <Botao onClick={props.aoConfirmar}>Reabrir com {cabecas} cabeças</Botao>
      </div>
    </section>
  );
}

function TabelaDosEncerrados(props: {
  readonly encerrados: DadosDosEncerradosDaTelaDeRebanho['encerrados'];
  readonly aoReabrir: (lote: LoteEncerradoDaTelaDeRebanho) => void;
}) {
  return (
    <TabelaDeLeitura
      rotulo="Lotes encerrados"
      chaveDaLinha={(lote) => lote.id}
      vazio="Nenhum lote encerrado."
      linhas={props.encerrados}
      colunas={[
        { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (lote) => `${lote.id} · ${lote.nome}` },
        { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (lote) => lote.pasto },
        { id: 'encerrado', titulo: 'Encerrado', tipo: 'texto', celula: (lote) => lote.encerradoEm },
        { id: 'motivo', titulo: 'Motivo', tipo: 'texto', celula: (lote) => lote.motivo },
        {
          id: 'animais',
          titulo: 'Animais',
          tipo: 'numero',
          celula: (lote) => (lote.zerados > 0 ? `${inteiro(lote.zerados)} zerados` : '0'),
        },
        {
          id: 'gmd',
          titulo: 'GMD ciclo',
          tipo: 'numero',
          celula: (lote) =>
            lote.gmdCicloKg === null ? (
              <span className="text-muted-foreground">sem pesagem</span>
            ) : (
              `${decimal(lote.gmdCicloKg, 2)} kg`
            ),
        },
        {
          id: 'acao',
          titulo: 'Ação',
          tipo: 'texto',
          celula: (lote) => (
            <Botao
              variante="texto"
              aria-label={`Reabrir ${lote.id}`}
              onClick={() => {
                props.aoReabrir(lote);
              }}
            >
              Reabrir
            </Botao>
          ),
        },
      ]}
    />
  );
}

export function TelaLotesEncerrados() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.encerrados);
  const [reabrindo, setReabrindo] = useState<LoteEncerradoDaTelaDeRebanho>();
  const { aviso, simular } = useSimulacao();
  return (
    <PaginaDaAba titulo="Rebanho" leitura={leitura}>
      {(conjunto) => (
        <>
          <p className="text-sm leading-5 text-muted-foreground">
            Lotes encerrados saem das listas, mas distribuições, mortes, nascimentos e pesagens continuam nos
            relatórios. Só o administrador reabre um lote.
          </p>
          <TabelaDosEncerrados encerrados={conjunto.encerrados} aoReabrir={setReabrindo} />
          {reabrindo === undefined ? null : (
            <ConfirmarReabertura
              lote={reabrindo}
              aoCancelar={() => {
                setReabrindo(undefined);
              }}
              aoConfirmar={() => {
                simular();
                setReabrindo(undefined);
              }}
            />
          )}
          {aviso}
        </>
      )}
    </PaginaDaAba>
  );
}
