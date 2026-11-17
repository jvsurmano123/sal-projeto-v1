import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Lancamento {
  id: string;
  retiro_id: string;
}

interface Props<T extends Lancamento> {
  /** Lançamentos (linhas do banco) do período — um por retiro. */
  lancamentos: readonly T[];
  retiros: readonly { id: string; name: string }[];
  rotuloPeriodo: string;
  onEdit: (lancamento: T) => void;
  onDelete: (lancamento: T, rotulo: string) => void;
  /** 'botao' = botões com texto (ficha técnica); 'icone' = ícones (tabela). */
  variante?: 'botao' | 'icone';
}

/**
 * Editar/Excluir de um período. Na visão "Todos os retiros" um período junta
 * vários lançamentos (um por retiro): aí o usuário escolhe QUAL retiro, em vez
 * de o app pegar o primeiro da lista.
 */
export function AcoesDoPeriodo<T extends Lancamento>({
  lancamentos,
  retiros,
  rotuloPeriodo,
  onEdit,
  onDelete,
  variante = 'icone',
}: Props<T>) {
  if (lancamentos.length === 0) return null;

  const nomeRetiro = (l: T) => retiros.find((r) => r.id === l.retiro_id)?.name ?? 'Retiro';
  const rotulo = (l: T) => (lancamentos.length > 1 ? `${rotuloPeriodo} — ${nomeRetiro(l)}` : rotuloPeriodo);

  const gatilhoEditar = variante === 'botao' ? (
    <Button variant="outline" size="sm" className="rounded-none h-9 gap-1.5 text-xs">
      <Pencil size={14} /> Editar
    </Button>
  ) : (
    <button type="button" className="text-muted-foreground hover:text-signal transition-colors cursor-pointer" title="Editar lançamento" aria-label={`Editar lançamento de ${rotuloPeriodo}`}>
      <Pencil size={14} />
    </button>
  );

  const gatilhoExcluir = variante === 'botao' ? (
    <Button variant="outline" size="sm" className="rounded-none h-9 gap-1.5 text-xs text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10">
      <Trash2 size={14} /> Excluir
    </Button>
  ) : (
    <button type="button" className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer" title="Excluir lançamento" aria-label={`Excluir lançamento de ${rotuloPeriodo}`}>
      <Trash2 size={14} />
    </button>
  );

  if (lancamentos.length === 1) {
    const unico = lancamentos[0];
    return (
      <div className="flex items-center gap-1.5">
        {React.cloneElement(gatilhoEditar, { onClick: () => onEdit(unico) })}
        {React.cloneElement(gatilhoExcluir, { onClick: () => onDelete(unico, rotulo(unico)) })}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{gatilhoEditar}</DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="rounded-none">
          <DropdownMenuLabel className="text-xs">Editar qual retiro?</DropdownMenuLabel>
          {lancamentos.map((l) => (
            <DropdownMenuItem key={l.id} onSelect={() => onEdit(l)} className="rounded-none text-xs">
              {nomeRetiro(l)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{gatilhoExcluir}</DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="rounded-none">
          <DropdownMenuLabel className="text-xs">Excluir qual retiro?</DropdownMenuLabel>
          {lancamentos.map((l) => (
            <DropdownMenuItem key={l.id} onSelect={() => onDelete(l, rotulo(l))} className="rounded-none text-xs text-destructive">
              {nomeRetiro(l)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
