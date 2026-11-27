import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { SistemaTerminacao } from '../types';
import type { DadosSistema } from '../services/planoTaticoService';
import { Campo } from './Campo';
import { lerInteiroPositivo } from './formatar';

interface FormularioSistemaProps {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  /** Sistema em edição; `null` = novo. */
  sistema: SistemaTerminacao | null;
  /** Se lançar erro, o formulário fica aberto (quem chama mostra o erro). */
  onSalvar: (dados: DadosSistema) => Promise<void>;
}

type Erros = { nome?: string; dias_padrao?: string; capacidade?: string };

/** Opcional: vazio → null; preenchido precisa ser inteiro > 0. */
function lerOpcional(valor: string): { ok: true; valor: number | null } | { ok: false } {
  if (!valor.trim()) return { ok: true, valor: null };
  const n = lerInteiroPositivo(valor);
  return n == null ? { ok: false } : { ok: true, valor: n };
}

export function FormularioSistema({ aberto, onAbertoChange, sistema, onSalvar }: FormularioSistemaProps) {
  const [nome, setNome] = useState('');
  const [dias, setDias] = useState('');
  const [capacidade, setCapacidade] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (aberto) {
      setNome(sistema?.nome ?? '');
      setDias(sistema?.dias_padrao != null ? String(sistema.dias_padrao) : '');
      setCapacidade(sistema?.capacidade != null ? String(sistema.capacidade) : '');
      setErros({});
    }
  }, [aberto, sistema]);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const novos: Erros = {};
    const nomeLimpo = nome.replace(/\s+/g, ' ').trim();
    if (!nomeLimpo) novos.nome = 'Informe o nome do sistema.';
    const d = lerOpcional(dias);
    if (!d.ok) novos.dias_padrao = 'Use um número inteiro maior que zero, ou deixe em branco.';
    const c = lerOpcional(capacidade);
    if (!c.ok) novos.capacidade = 'Use um número inteiro maior que zero, ou deixe em branco.';
    setErros(novos);
    if (Object.keys(novos).length > 0 || !d.ok || !c.ok) return;
    setSalvando(true);
    try {
      await onSalvar({ nome: nomeLimpo, dias_padrao: d.valor, capacidade: c.valor });
      onAbertoChange(false);
    } catch {
      /* a página mostra o erro; o formulário fica aberto */
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !salvando && onAbertoChange(v)}>
      <DialogContent className="max-w-md rounded-none p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold text-foreground">
            {sistema ? 'Editar sistema de terminação' : 'Novo sistema de terminação'}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Dias padrão e capacidade são opcionais. Passar da capacidade só gera um alerta no cronograma.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} noValidate className="space-y-4">
          <Campo id="sistema-nome" rotulo="Nome" erro={erros.nome}>
            <Input
              id="sistema-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              aria-invalid={!!erros.nome}
              aria-describedby={erros.nome ? 'sistema-nome-erro' : undefined}
              className="rounded-none"
            />
          </Campo>
          <Campo id="sistema-dias" rotulo="Dias padrão (opcional)" erro={erros.dias_padrao} ajuda="Preenche os dias ao lançar uma entrada neste sistema.">
            <Input
              id="sistema-dias"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={dias}
              onChange={(e) => setDias(e.target.value)}
              aria-invalid={!!erros.dias_padrao}
              aria-describedby={erros.dias_padrao ? 'sistema-dias-erro' : undefined}
              className="rounded-none"
            />
          </Campo>
          <Campo id="sistema-capacidade" rotulo="Capacidade em cabeças (opcional)" erro={erros.capacidade}>
            <Input
              id="sistema-capacidade"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={capacidade}
              onChange={(e) => setCapacidade(e.target.value)}
              aria-invalid={!!erros.capacidade}
              aria-describedby={erros.capacidade ? 'sistema-capacidade-erro' : undefined}
              className="rounded-none"
            />
          </Campo>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="rounded-none" disabled={salvando} onClick={() => onAbertoChange(false)}>
              Voltar
            </Button>
            <Button type="submit" className="rounded-none bg-signal text-signal-foreground hover:bg-signal/90" disabled={salvando}>
              {salvando && <Loader2 className="animate-spin" />}
              Salvar sistema
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
