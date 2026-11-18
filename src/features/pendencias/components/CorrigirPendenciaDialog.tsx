import React, { useEffect, useId, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { corrigir, type ItemOutboxVisivel } from '@/lib/outbox';
import { supabase } from '@/lib/supabase';
import { ajusteEmConflito, camposEditaveis, payloadAjusteConfirmado, podeCorrigir, type ValorEditavel } from '../lib/estadoItem';

interface CorrigirPendenciaDialogProps {
  item: ItemOutboxVisivel | null;
  onFechar: () => void;
  onCorrigido: (item: ItemOutboxVisivel) => void;
}

type Rascunho = Record<string, string | boolean>;

function paraRascunho(campos: Array<[string, ValorEditavel]>): Rascunho {
  const r: Rascunho = {};
  for (const [chave, valor] of campos) {
    r[chave] = typeof valor === 'boolean' ? valor : valor === null ? '' : String(valor);
  }
  return r;
}

/**
 * Formulário simples para corrigir os campos de um lançamento com problema.
 * O núcleo valida com `Executor.validarCorrecao`; a mensagem de recusa
 * aparece aqui mesmo.
 */
export const CorrigirPendenciaDialog: React.FC<CorrigirPendenciaDialogProps> = ({
  item,
  onFechar,
  onCorrigido,
}) => {
  const idBase = useId();
  const campos = item ? camposEditaveis(item.payload) : [];
  const [rascunho, setRascunho] = useState<Rascunho>({});
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (item) setRascunho(paraRascunho(camposEditaveis(item.payload)));
    setErro(null);
  }, [item]);

  const conflito = item ? ajusteEmConflito(item) : null;
  const loteId = conflito ? String((conflito.payload as { lote_id?: unknown }).lote_id ?? '') : '';
  const [atual, setAtual] = useState<number | null | 'erro'>(null);

  useEffect(() => {
    setAtual(null);
    if (!loteId) return;
    let ativo = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('lots').select('animal_count').eq('id', loteId).maybeSingle();
        const n = (data as { animal_count?: number | null } | null)?.animal_count;
        if (ativo) setAtual(error || typeof n !== 'number' ? 'erro' : n);
      } catch {
        if (ativo) setAtual('erro');
      }
    })();
    return () => { ativo = false; };
  }, [loteId, item]);

  const editavel = item ? podeCorrigir(item) : false;
  const idErro = `${idBase}-erro`;

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    const original = item.payload as Record<string, unknown>;
    const novo: Record<string, unknown> = { ...original };

    for (const [chave, valorOriginal] of campos) {
      const valor = rascunho[chave];
      if (typeof valorOriginal === 'number') {
        const texto = String(valor).trim().replace(',', '.');
        const numero = Number(texto);
        if (texto === '' || !Number.isFinite(numero)) {
          setErro(`Informe um número válido em "${chave}".`);
          return;
        }
        novo[chave] = numero;
      } else if (typeof valorOriginal === 'boolean') {
        novo[chave] = Boolean(valor);
      } else if (valorOriginal === null) {
        novo[chave] = valor === '' ? null : valor;
      } else {
        novo[chave] = valor;
      }
    }

    setSalvando(true);
    setErro(null);
    try {
      await corrigir(item.id, novo);
      onCorrigido(item);
    } catch (falha) {
      setErro(falha instanceof Error && falha.message ? falha.message : 'Não foi possível salvar a correção.');
    } finally {
      setSalvando(false);
    }
  };

  const aplicarComBaseAtual = async () => {
    if (!item || !conflito || typeof atual !== 'number') return;
    setSalvando(true);
    setErro(null);
    try {
      await corrigir(item.id, payloadAjusteConfirmado(conflito.payload));
      onCorrigido(item);
    } catch (falha) {
      setErro(falha instanceof Error && falha.message ? falha.message : 'Não foi possível salvar a correção.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={item !== null} onOpenChange={(aberto) => { if (!aberto) onFechar(); }}>
      <DialogContent className="max-w-md rounded-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold">Corrigir lançamento</DialogTitle>
          <DialogDescription>
            {item ? `${item.rotulo}${item.descricao ? ` · ${item.descricao}` : ''}` : ''}
          </DialogDescription>
        </DialogHeader>

        {item && conflito ? (
          <>
            <p className="text-sm text-muted-foreground">
              O lote mudou desde que você abriu o formulário (morte, nascimento ou transferência).
            </p>
            {atual === null && <p className="text-sm text-muted-foreground">Lendo a quantidade atual…</p>}
            {typeof atual === 'number' && (
              <p className="text-sm text-foreground">
                Quantidade atual no servidor: <strong>{atual}</strong>. Seu ajuste vai definir:{' '}
                <strong>{conflito.novaQuantidade}</strong>.
              </p>
            )}
            {atual === 'erro' && (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível ler a quantidade atual agora. Tente de novo com internet ou descarte o lançamento.
              </p>
            )}
            {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" className="min-h-11" onClick={onFechar} disabled={salvando}>
                Cancelar
              </Button>
              <Button type="button" className="min-h-11" disabled={salvando || typeof atual !== 'number'} onClick={aplicarComBaseAtual}>
                {salvando ? 'Enviando…' : 'Aplicar este ajuste mesmo assim'}
              </Button>
            </DialogFooter>
          </>
        ) : item && !editavel ? (
          <>
            <p className="text-sm text-muted-foreground">
              Este tipo de lançamento não pode ser corrigido aqui. Se o problema não se resolver com
              "Tentar de novo", descarte e lance de novo.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" className="min-h-11" onClick={onFechar}>
                Fechar
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={salvar} noValidate className="flex flex-col gap-4">
            {item?.erro?.mensagem && (
              <p className="text-sm text-destructive">Problema: {item.erro.mensagem}</p>
            )}
            {campos.map(([chave, valorOriginal]) => {
              const id = `${idBase}-${chave}`;
              if (typeof valorOriginal === 'boolean') {
                return (
                  <label key={chave} htmlFor={id} className="flex min-h-11 items-center gap-3 text-sm font-medium">
                    <input
                      id={id}
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={Boolean(rascunho[chave])}
                      onChange={(ev) => setRascunho((r) => ({ ...r, [chave]: ev.target.checked }))}
                    />
                    {chave}
                  </label>
                );
              }
              return (
                <div key={chave} className="flex flex-col gap-1.5">
                  <label htmlFor={id} className="text-sm font-medium">{chave}</label>
                  <input
                    id={id}
                    type="text"
                    inputMode={typeof valorOriginal === 'number' ? 'decimal' : undefined}
                    aria-describedby={erro ? idErro : undefined}
                    aria-invalid={erro ? true : undefined}
                    className="min-h-11 rounded-none border border-dashed border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    value={String(rascunho[chave] ?? '')}
                    onChange={(ev) => setRascunho((r) => ({ ...r, [chave]: ev.target.value }))}
                  />
                </div>
              );
            })}
            {erro && (
              <p id={idErro} role="alert" className="text-sm text-destructive">{erro}</p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" className="min-h-11" onClick={onFechar} disabled={salvando}>
                Cancelar
              </Button>
              <Button type="submit" className="min-h-11" disabled={salvando}>
                {salvando ? 'Salvando…' : 'Salvar e enviar'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
