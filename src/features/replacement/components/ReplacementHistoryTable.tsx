import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import type { MergedReplacementRow } from '@/lib/aggregation';

interface ReplacementHistoryTableProps {
  data: MergedReplacementRow[];
}

type ColumnDef = {
  key: keyof MergedReplacementRow | 'period';
  label: string;
  decimals?: number;
  prefix?: string;
  suffix?: string;
};

const COLUMNS: ColumnDef[] = [
  { key: 'period', label: 'Período' },
  { key: 'num_animals', label: 'Animais' },
  { key: 'avg_weight_kg', label: 'Peso Médio', decimals: 1, suffix: ' kg' },
  { key: 'avg_price_arroba', label: 'Preço @', decimals: 2, prefix: 'R$ ' },
  { key: 'price_per_kg', label: 'Preço/kg', decimals: 2, prefix: 'R$ ' },
  { key: 'freight_cost', label: 'Frete', decimals: 2, prefix: 'R$ ' },
  { key: 'commission_cost', label: 'Comissão', decimals: 2, prefix: 'R$ ' },
  { key: 'totalPrice', label: 'Custo Total', decimals: 2, prefix: 'R$ ' },
];

function formatCellValue(val: unknown, col: ColumnDef): string {
  if (val == null) return '—';
  if (typeof val === 'number' && col.decimals != null) {
    return (col.prefix || '') + val.toLocaleString('pt-BR', { minimumFractionDigits: col.decimals, maximumFractionDigits: col.decimals }) + (col.suffix || '');
  }
  return (col.prefix || '') + String(val) + (col.suffix || '');
}

export const ReplacementHistoryTable: React.FC<ReplacementHistoryTableProps> = ({ data }) => {
  const [copied, setCopied] = React.useState(false);

  if (data.length === 0) return null;

  const handleCopy = async () => {
    const header = COLUMNS.map((c) => c.label).join('\t');
    const rows = data.map((row) =>
      COLUMNS.map((col) => formatCellValue((row as any)[col.key], col)).join('\t')
    );
    const tsv = [header, ...rows].join('\n');

    await navigator.clipboard.writeText(tsv);
    setCopied(true);
    toast.success('Dados copiados');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="rounded-none">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-xs font-bold uppercase tracking-[0.08em] text-foreground">Histórico de Reposição</CardTitle>
        <Button variant="outline" size="sm" onClick={handleCopy} className="h-8 text-xs gap-1.5 rounded-none">
          {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
          {copied ? 'Copiado' : 'Copiar dados'}
        </Button>
      </CardHeader>
      <CardContent className="pt-0 overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-border">
              {COLUMNS.map((col) => (
                <th key={col.key} className="text-left py-2 px-2 font-semibold text-muted-foreground whitespace-nowrap">{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-b border-border/50 hover:bg-muted/50 transition-colors">
                {COLUMNS.map((col) => (
                  <td key={col.key} className="py-2 px-2 text-foreground whitespace-nowrap font-mono text-[11px]">
                    {formatCellValue((row as any)[col.key], col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
};
