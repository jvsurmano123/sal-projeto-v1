import { Botao } from '@central/ui';
import { ChevronDown, Download, RefreshCw } from 'lucide-react';
import { useState } from 'react';

const SAIDAS = [
  { id: 'auditoria', rotulo: 'Auditoria (PDF)', descricao: 'Registro de cada lançamento, com local e quem lançou.' },
  { id: 'desvios', rotulo: 'Desvios (PDF)', descricao: 'Só o que fugiu da instrução.' },
  { id: 'planilha', rotulo: 'Planilha (XLSX)', descricao: 'Todas as linhas do filtro, para abrir no Excel.' },
];

export function AcoesDasDistribuicoes(props: {
  readonly aoAtualizar: () => void;
  readonly aoExportar: (saida: string) => void;
}) {
  const [aberto, setAberto] = useState<'sim' | 'nao'>('nao');
  return (
    <div className="relative flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <Botao variante="secundario" onClick={props.aoAtualizar}>
          <RefreshCw aria-hidden="true" className="size-4" />
          Atualizar
        </Botao>
        <Botao
          aria-expanded={aberto === 'sim'}
          onClick={() => {
            setAberto(aberto === 'sim' ? 'nao' : 'sim');
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          Exportar
          <ChevronDown aria-hidden="true" className="size-4" />
        </Botao>
      </div>
      {aberto === 'sim' ? (
        <ul
          aria-label="Saídas de exportação"
          className="absolute top-full right-0 z-10 mt-2 flex w-[min(420px,calc(100vw-32px))] flex-col divide-y divide-border border border-border bg-card shadow-flutuante"
        >
          {SAIDAS.map((saida) => (
            <li key={saida.id}>
              <button
                type="button"
                className="flex min-h-11 w-full flex-col px-3 py-2 text-left hover:bg-secondary"
                onClick={() => {
                  props.aoExportar(saida.rotulo);
                  setAberto('nao');
                }}
              >
                <span className="text-sm font-medium">{saida.rotulo}</span>
                <span className="text-[13px] text-muted-foreground">{saida.descricao}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
