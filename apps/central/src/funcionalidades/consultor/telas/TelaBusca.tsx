import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Entrada, Filtros, Vazio } from '../../comum';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { ResultadoDeBusca, TipoDeResultado } from '../tipos.ts';

type Filtro = 'todos' | TipoDeResultado;

export const prancheta = 'T-111' as const;

const TIPOS: ReadonlyArray<{ readonly valor: TipoDeResultado; readonly rotulo: string }> = [
  { valor: 'cliente', rotulo: 'Clientes' },
  { valor: 'fazenda', rotulo: 'Fazendas' },
  { valor: 'lote', rotulo: 'Lotes' },
  { valor: 'pasto', rotulo: 'Pastos' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'documento', rotulo: 'Documentos' },
];

function doTermo(resultados: ReadonlyArray<ResultadoDeBusca>, termo: string) {
  const busca = termo.trim().toLowerCase();
  return resultados.filter((resultado) => `${resultado.titulo} ${resultado.contexto}`.toLowerCase().includes(busca));
}

function GrupoDeResultados(props: { readonly rotulo: string; readonly itens: ReadonlyArray<ResultadoDeBusca> }) {
  return (
    <section>
      <h2 className="bg-secondary px-4 py-2 font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {props.rotulo}
      </h2>
      <ul className="flex flex-col divide-y divide-border border-b border-border">
        {props.itens.map((resultado) => (
          <li key={resultado.id} className="flex flex-col gap-0.5 px-4 py-3">
            <span className="text-base leading-5 font-semibold">{resultado.titulo}</span>
            <span className="text-sm leading-[18px] text-muted-foreground">{resultado.contexto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CorpoDaBusca({ resultados }: { readonly resultados: ReadonlyArray<ResultadoDeBusca> }) {
  const [termo, setTermo] = useState('');
  const [escolhido, setEscolhido] = useState<Filtro>('todos');
  const achados = doTermo(resultados, termo);
  const contar = (tipo: TipoDeResultado) => achados.filter((achado) => achado.tipo === tipo).length;
  const presentes = TIPOS.filter(({ valor }) => contar(valor) > 0);
  const tipo = escolhido !== 'todos' && contar(escolhido) === 0 ? 'todos' : escolhido;
  const opcoes = [
    { valor: 'todos' as const, rotulo: `Tudo · ${String(achados.length)}` },
    ...presentes.map(({ valor, rotulo }) => ({ valor, rotulo: `${rotulo} ${String(contar(valor))}` })),
  ];
  return (
    <>
      <Entrada
        rotulo="Buscar cliente, fazenda, lote, pasto, entrega ou documento"
        type="search"
        valor={termo}
        aoMudar={setTermo}
      />
      <Filtros rotulo="Tipo de resultado" opcoes={opcoes} ativo={tipo} aoMudar={setEscolhido} />
      <p role="status" className="sr-only">
        {achados.length} resultado(s)
      </p>
      {achados.length === 0 ? (
        <Vazio titulo="Nada encontrado">
          <p className="text-foreground">Nada encontrado para &quot;{termo.trim()}&quot; na sua carteira.</p>
          <p>Dica: procure pelo nome do lote ou da fazenda. A busca só funciona com internet.</p>
        </Vazio>
      ) : (
        <div className="flex flex-col border-t border-border bg-card">
          {presentes
            .filter(({ valor }) => tipo === 'todos' || tipo === valor)
            .map(({ valor, rotulo }) => (
              <GrupoDeResultados
                key={valor}
                rotulo={rotulo}
                itens={achados.filter((achado) => achado.tipo === valor)}
              />
            ))}
        </div>
      )}
      <p className="text-sm text-muted-foreground">Só online · mostra só o que você tem permissão de ver</p>
    </>
  );
}

export function TelaBusca() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo ler={exemplos.consultor.lerBusca} origemDe={origemDosDados} sobretitulo="Só online" titulo="Busca">
      {(busca) => <CorpoDaBusca resultados={busca.resultados} />}
    </TelaDeExemplo>
  );
}
