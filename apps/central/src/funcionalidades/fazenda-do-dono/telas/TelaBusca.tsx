import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Entrada, Filtros, Vazio } from '../../comum';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { ResultadoDeBusca } from '../tipos.ts';

export const prancheta = 'T-111' as const;

type Filtro = 'todos' | ResultadoDeBusca['tipo'];

const TIPOS: ReadonlyArray<{ readonly valor: Filtro; readonly rotulo: string }> = [
  { valor: 'todos', rotulo: 'Tudo' },
  { valor: 'lote', rotulo: 'Lotes' },
  { valor: 'pasto', rotulo: 'Pastos' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'documento', rotulo: 'Documentos' },
];

function CorpoDaBusca({ resultados }: { readonly resultados: ReadonlyArray<ResultadoDeBusca> }) {
  const { fazenda } = usePermissoes();
  const [termo, setTermo] = useState('');
  const [tipo, setTipo] = useState<Filtro>('todos');
  const busca = termo.trim().toLowerCase();
  const achados = resultados.filter(
    (resultado) =>
      (tipo === 'todos' || resultado.tipo === tipo) &&
      `${resultado.titulo} ${resultado.contexto}`.toLowerCase().includes(busca),
  );
  return (
    <>
      <Entrada
        rotulo={`Buscar em ${fazenda.nome}: lote, pasto, entrega…`}
        type="search"
        valor={termo}
        aoMudar={setTermo}
      />
      <Filtros rotulo="Tipo de resultado" opcoes={TIPOS} ativo={tipo} aoMudar={setTipo} />
      <p role="status" className="text-[13px] text-muted-foreground">
        {achados.length} resultado(s) · a busca só funciona com internet
      </p>
      {achados.length === 0 ? (
        <Vazio titulo="Nada encontrado">Tente outro nome ou tire o filtro de tipo.</Vazio>
      ) : (
        <ul className="flex flex-col divide-y divide-border border border-border bg-card">
          {achados.map((resultado) => (
            <li key={resultado.id} className="flex flex-col gap-0.5 px-4 py-3 text-sm">
              <span className="font-medium">{resultado.titulo}</span>
              <span className="text-[13px] text-muted-foreground">{resultado.contexto}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function TelaBusca() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda ler={exemplos.fazenda.lerBusca} area="Só online" titulo="Busca">
      {(resultados) => <CorpoDaBusca resultados={resultados} />}
    </TelaDaFazenda>
  );
}
