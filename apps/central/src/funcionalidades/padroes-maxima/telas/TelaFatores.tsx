import type { ConteudoDosFatores } from '@central/dominio';
import { useState } from 'react';
import { CelulaEditavel } from '../componentes/CelulaEditavel.tsx';
import { CorpoDoPadrao } from '../componentes/CorpoDoPadrao.tsx';
import { TelaDoPadraoDocumental, type EditorDoPadrao } from '../componentes/TelaDoPadraoDocumental.tsx';
import { gravacaoNaBarra } from '../dados/gravacaoNaBarra.ts';
import { motivoParaNaoPublicar } from '../dados/padraoNaTela.ts';
import type { FatorDeCondicao, ToleranciaDeSuplemento } from '../tipos.ts';

export const prancheta = 'T-603' as const;

const CABECALHO = 'bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground';

function toleranciaInvalida(tolerancia: ToleranciaDeSuplemento): boolean {
  return tolerancia.maximo < tolerancia.minimo;
}

function contar(fatores: ReadonlyArray<FatorDeCondicao>, tolerancias: ReadonlyArray<ToleranciaDeSuplemento>): number {
  const dosFatores = fatores.filter((f) => f.fator !== f.fatorOriginal).length;
  const dasTolerancias = tolerancias.reduce(
    (soma, t) => soma + Number(t.minimo !== t.minimoOriginal) + Number(t.maximo !== t.maximoOriginal),
    0,
  );
  return dosFatores + dasTolerancias;
}

function TabelaDeFatores(props: {
  readonly fatores: ReadonlyArray<FatorDeCondicao>;
  readonly aoMudar: (escore: number, fator: number) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Fator de condição corporal" className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={`${CABECALHO} text-left`}>
              Escore corporal
            </th>
            <th scope="col" className={`${CABECALHO} text-right`}>
              Fator sobre o consumo
            </th>
          </tr>
        </thead>
        <tbody>
          {props.fatores.map((f) => (
            <tr key={f.escore} className="border-t border-border">
              <th scope="row" className="px-3 py-1.5 text-left font-semibold">
                {f.escore} · {f.rotulo}
              </th>
              <td className="px-1 py-1 text-right">
                <CelulaEditavel
                  rotulo={`Fator do escore ${String(f.escore)}`}
                  valor={f.fator}
                  original={f.fatorOriginal}
                  casas={2}
                  invalida="nao"
                  aoMudar={(valor) => {
                    props.aoMudar(f.escore, valor);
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

type EdicaoDaTolerancia = { readonly id: string; readonly campo: 'minimo' | 'maximo'; readonly valor: number };

function LinhaDaTolerancia(props: {
  readonly tolerancia: ToleranciaDeSuplemento;
  readonly aoMudar: (edicao: EdicaoDaTolerancia) => void;
}) {
  const t = props.tolerancia;
  return (
    <tr className="border-t border-border">
      <th scope="row" className="px-3 py-1.5 text-left font-semibold">
        {t.suplemento}
      </th>
      <td className="px-1 py-1 text-right">
        <CelulaEditavel
          rotulo={`Mínimo de ${t.suplemento}`}
          valor={t.minimo}
          original={t.minimoOriginal}
          casas={0}
          invalida="nao"
          aoMudar={(valor) => {
            props.aoMudar({ id: t.id, campo: 'minimo', valor });
          }}
        />
      </td>
      <td className="px-1 py-1 text-right">
        <CelulaEditavel
          rotulo={`Máximo de ${t.suplemento}`}
          valor={t.maximo}
          original={t.maximoOriginal}
          casas={0}
          invalida={toleranciaInvalida(t) ? 'sim' : 'nao'}
          aoMudar={(valor) => {
            props.aoMudar({ id: t.id, campo: 'maximo', valor });
          }}
        />
      </td>
      <td className={`px-3 py-1.5 ${toleranciaInvalida(t) ? 'text-status-danger' : 'text-muted-foreground'}`}>
        {toleranciaInvalida(t) ? 'Máx. menor que o mín.' : t.observacao}
      </td>
    </tr>
  );
}

function TabelaDeTolerancias(props: {
  readonly tolerancias: ReadonlyArray<ToleranciaDeSuplemento>;
  readonly aoMudar: (edicao: EdicaoDaTolerancia) => void;
}) {
  return (
    <div className="overflow-x-auto border border-border bg-card">
      <table aria-label="Tolerância por suplemento" className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className={`${CABECALHO} text-left`}>
              Suplemento
            </th>
            <th scope="col" className={`${CABECALHO} text-right`}>
              Mín. g/cab/dia
            </th>
            <th scope="col" className={`${CABECALHO} text-right`}>
              Máx. g/cab/dia
            </th>
            <th scope="col" className={`${CABECALHO} text-left`}>
              Observação
            </th>
          </tr>
        </thead>
        <tbody>
          {props.tolerancias.map((t) => (
            <LinhaDaTolerancia key={t.id} tolerancia={t} aoMudar={props.aoMudar} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function fatoresNaTela(conteudo: ConteudoDosFatores, publicado: ConteudoDosFatores | null) {
  const fatores = conteudo.fatores.map((f) => ({
    ...f,
    fatorOriginal: publicado?.fatores.find(({ escore }) => escore === f.escore)?.fator ?? f.fator,
  }));
  const tolerancias = conteudo.tolerancias.map((t) => {
    const original = publicado?.tolerancias.find(({ id }) => id === t.id) ?? t;
    return { ...t, minimoOriginal: original.minimo, maximoOriginal: original.maximo };
  });
  return { fatores, tolerancias };
}

function Editor({ tela, gravacao }: EditorDoPadrao<'fatores'>) {
  const [conteudo, setConteudo] = useState(tela.inicial);
  const { fatores, tolerancias } = fatoresNaTela(conteudo, tela.publicado);
  const invalidas = tolerancias.filter(toleranciaInvalida).length;
  const motivo = invalidas > 0 ? `${String(invalidas)} tolerância inválida` : motivoParaNaoPublicar(conteudo);
  return (
    <CorpoDoPadrao
      codigo="T-603"
      titulo="Fatores e tolerâncias"
      documento={tela.documento}
      alteracoes={contar(fatores, tolerancias)}
      gravacao={gravacaoNaBarra(gravacao, conteudo)}
      {...(motivo === undefined ? {} : { motivoParaNaoPublicar: motivo })}
    >
      {() => (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <TabelaDeFatores
            fatores={fatores}
            aoMudar={(escore, fator) => {
              setConteudo((atual) => ({
                ...atual,
                fatores: atual.fatores.map((f) => (f.escore === escore ? { ...f, fator } : f)),
              }));
            }}
          />
          <TabelaDeTolerancias
            tolerancias={tolerancias}
            aoMudar={(edicao) => {
              setConteudo((atual) => ({
                ...atual,
                tolerancias: atual.tolerancias.map((t) =>
                  t.id === edicao.id ? { ...t, [edicao.campo]: edicao.valor } : t,
                ),
              }));
            }}
          />
        </div>
      )}
    </CorpoDoPadrao>
  );
}

export function TelaFatores() {
  return (
    <TelaDoPadraoDocumental tipo="fatores" rotulo="Abrindo os fatores…">
      {(editor) => <Editor {...editor} />}
    </TelaDoPadraoDocumental>
  );
}
