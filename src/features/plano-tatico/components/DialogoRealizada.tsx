import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { EntradaPlanejada } from '../types';
import { Campo } from './Campo';
import { ehDiaValido, formatarDia, formatarInteiro, lerInteiroPositivo } from './formatar';

interface DialogoRealizadaProps {
  entrada: EntradaPlanejada | null;
  onFechar: () => void;
  /** Se lançar erro, o diálogo fica aberto (quem chama mostra o erro). */
  onConfirmar: (dataReal: string, cabecasReais: number) => Promise<void>;
}

/** Marca a entrada como Realizada, pedindo a data e as cabeças que entraram de fato. */
export function DialogoRealizada({ entrada, onFechar, onConfirmar }: DialogoRealizadaProps) {
  const [data, setData] = useState('');
  const [cabecas, setCabecas] = useState('');
  const [erros, setErros] = useState<{ data?: string; cabecas?: string }>({});
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (entrada) {
      // Pré-preenchidas com o planejado (ou o real, se já estava realizada).
      setData(entrada.data_entrada_real ?? entrada.data_entrada);
      setCabecas(String(entrada.cabecas_reais ?? entrada.cabecas));
      setErros({});
    }
  }, [entrada]);

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = lerInteiroPositivo(cabecas);
    const novos: { data?: string; cabecas?: string } = {};
    if (!ehDiaValido(data)) novos.data = 'Informe a data em que as cabeças entraram (ano de 2000 a 2100).';
    if (n == null) novos.cabecas = 'Informe as cabeças que entraram (número inteiro de 1 a 1.000.000).';
    setErros(novos);
    if (novos.data || novos.cabecas || n == null) return;
    setSalvando(true);
    try {
      await onConfirmar(data, n);
      onFechar();
    } catch {
      /* a página mostra o erro */
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={!!entrada} onOpenChange={(v) => !v && !salvando && onFechar()}>
      <DialogContent className="max-w-md rounded-none p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold text-foreground">Marcar como realizada</DialogTitle>
          {entrada && (
            <DialogDescription className="text-sm text-muted-foreground">
              Planejado: {formatarInteiro(entrada.cabecas)} cabeças em {formatarDia(entrada.data_entrada)}. Informe o que
              entrou de fato; o planejado continua guardado.
            </DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={confirmar} noValidate className="space-y-4">
          <Campo id="realizada-data" rotulo="Data de entrada real" erro={erros.data}>
            <Input
              id="realizada-data"
              type="date"
              min="2000-01-01"
              max="2100-12-31"
              value={data}
              onChange={(e) => setData(e.target.value)}
              aria-invalid={!!erros.data}
              aria-describedby={erros.data ? 'realizada-data-erro' : undefined}
              className="rounded-none"
            />
          </Campo>
          <Campo id="realizada-cabecas" rotulo="Cabeças reais" erro={erros.cabecas}>
            <Input
              id="realizada-cabecas"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={cabecas}
              onChange={(e) => setCabecas(e.target.value)}
              aria-invalid={!!erros.cabecas}
              aria-describedby={erros.cabecas ? 'realizada-cabecas-erro' : undefined}
              className="rounded-none"
            />
          </Campo>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="rounded-none" disabled={salvando} onClick={onFechar}>
              Voltar
            </Button>
            <Button type="submit" className="rounded-none bg-signal text-signal-foreground hover:bg-signal/90" disabled={salvando}>
              {salvando && <Loader2 className="animate-spin" />}
              Confirmar realizada
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
