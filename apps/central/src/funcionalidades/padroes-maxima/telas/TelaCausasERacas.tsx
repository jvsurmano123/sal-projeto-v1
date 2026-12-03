import { Abas } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, textoDoNumero, useLeitura } from '../../comum';
import { CorpoDoPadrao, type ModoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { Interruptor } from '../componentes/Interruptor.tsx';
import type { CausasERacasDeExemplo, ItemDaLista } from '../tiposDosEditores.ts';

export const prancheta = 'T-612' as const;

function Lista(props: {
  readonly rotulo: string;
  readonly cabecalho: string;
  readonly itens: ReadonlyArray<ItemDaLista>;
  readonly modo: ModoDoPadrao;
  readonly aoAlternar: (id: string) => void;
}) {
  const titulo = 'px-4 py-2.5 text-xs font-semibold text-muted-foreground';
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label={props.rotulo} className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          <col />
          <col className="w-[140px]" />
          <col className="w-[140px]" />
        </colgroup>
        <thead>
          <tr className="bg-secondary">
            <th scope="col" className={`${titulo} text-left`}>
              {props.cabecalho}
            </th>
            <th scope="col" className={`${titulo} text-right`}>
              Usada em
            </th>
            <th scope="col" className={`${titulo} text-right`}>
              Ativa
            </th>
          </tr>
        </thead>
        <tbody>
          {props.itens.map((item) => (
            <tr
              key={item.id}
              className={`border-t border-border ${item.ativa === 'sim' ? '' : 'text-muted-foreground'}`}
            >
              <th scope="row" className="px-4 py-3 text-left font-semibold">
                {item.nome}
              </th>
              <td className="px-4 py-3 text-right tabular-nums">{textoDoNumero(item.usadaEm)}</td>
              <td className="px-4 py-2">
                <span className="flex justify-end">
                  <Interruptor
                    rotulo={`${item.nome} ativa`}
                    estado={item.ativa === 'sim' ? 'ligado' : 'desligado'}
                    modo={props.modo === 'publicado' ? 'travado' : 'editavel'}
                    aoMudar={() => {
                      props.aoAlternar(item.id);
                    }}
                  />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function alternar(itens: ReadonlyArray<ItemDaLista>, id: string): ItemDaLista[] {
  return itens.map((item) => (item.id === id ? { ...item, ativa: item.ativa === 'sim' ? 'nao' : 'sim' } : item));
}

function Editor({ exemplo }: { readonly exemplo: CausasERacasDeExemplo }) {
  const [aba, setAba] = useState('causas');
  const [causas, setCausas] = useState(exemplo.causas);
  const [racas, setRacas] = useState(exemplo.racas);
  const alteracoes =
    causas.filter((c, i) => c.ativa !== exemplo.causas[i]?.ativa).length +
    racas.filter((r, i) => r.ativa !== exemplo.racas[i]?.ativa).length;
  const abas = [
    { id: 'causas', rotulo: `Causas de morte (${String(exemplo.totalDeCausas)})` },
    { id: 'racas', rotulo: `Raças (${String(exemplo.totalDeRacas)})` },
  ];
  return (
    <CorpoDoPadrao
      codigo="T-612"
      titulo="Causas de morte e raças"
      documento={exemplo.documento}
      alteracoes={alteracoes}
    >
      {(modo) => (
        <>
          <Abas rotulo="Lista do padrão" abas={abas} ativa={aba} aoMudar={setAba}>
            <div className="pt-4">
              {aba === 'causas' ? (
                <Lista
                  rotulo="Causas de morte"
                  cabecalho="Causa"
                  itens={causas}
                  modo={modo}
                  aoAlternar={(id) => {
                    setCausas((a) => alternar(a, id));
                  }}
                />
              ) : (
                <Lista
                  rotulo="Raças"
                  cabecalho="Raça"
                  itens={racas}
                  modo={modo}
                  aoAlternar={(id) => {
                    setRacas((a) => alternar(a, id));
                  }}
                />
              )}
            </div>
          </Abas>
          <p className="text-[13px] leading-5 text-muted-foreground">
            Item usado não se apaga: só desativa. Some das listas novas e continua nos registros antigos.
          </p>
        </>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaCausasERacas() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.padroes.lerCausasERacas);
  return (
    <MolduraDaPagina>
      <ConteudoDaLeitura leitura={leitura} rotulo="Abrindo as listas…">
        {(exemplo) => <Editor exemplo={exemplo} />}
      </ConteudoDaLeitura>
    </MolduraDaPagina>
  );
}
