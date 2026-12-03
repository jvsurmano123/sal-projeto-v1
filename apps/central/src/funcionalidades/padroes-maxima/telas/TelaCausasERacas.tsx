import { Abas } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Marcador, textoDoNumero, useLeitura } from '../../comum';
import { CorpoDoPadrao, type ModoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import type { CausasERacasDeExemplo, ItemDaLista } from '../tiposDosEditores.ts';

export const prancheta = 'T-612' as const;

function Lista(props: {
  readonly rotulo: string;
  readonly itens: ReadonlyArray<ItemDaLista>;
  readonly modo: ModoDoPadrao;
  readonly aoAlternar: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label={props.rotulo} className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-secondary text-xs font-semibold text-muted-foreground">
            <th scope="col" className="px-3 py-2 text-left">
              Nome
            </th>
            <th scope="col" className="px-3 py-2 text-right">
              Usada em
            </th>
            <th scope="col" className="px-3 py-2 text-left">
              Ativa
            </th>
          </tr>
        </thead>
        <tbody>
          {props.itens.map((item) => (
            <tr key={item.id} className="border-t border-border">
              <th scope="row" className="px-3 py-2 text-left font-semibold">
                {item.nome}
              </th>
              <td className="px-3 py-2 text-right tabular-nums">{textoDoNumero(item.usadaEm)}</td>
              <td className="px-3 py-1">
                <Marcador
                  rotulo={`${item.nome} ativa`}
                  checked={item.ativa === 'sim'}
                  disabled={props.modo === 'publicado'}
                  aoMudar={() => {
                    props.aoAlternar(item.id);
                  }}
                />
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
                  itens={causas}
                  modo={modo}
                  aoAlternar={(id) => {
                    setCausas((a) => alternar(a, id));
                  }}
                />
              ) : (
                <Lista
                  rotulo="Raças"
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
