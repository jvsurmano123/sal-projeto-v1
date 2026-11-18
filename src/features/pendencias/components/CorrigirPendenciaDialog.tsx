import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ROTA_ENTRADA_ESTOQUE } from '@/features/supplements/components/BatidasEmConflito';
import { corrigir, efeitosPendentes, type ItemOutboxVisivel } from '@/lib/outbox';
import { mexeNasCabecasDoLote } from '@/lib/outbox/efeitosDoLote';
import { supabase } from '@/lib/supabase';
import {
  ajusteEmConflito,
  camposEditaveis,
  camposIdentificadores,
  destinosDe,
  ingredientesDe,
  montarPayloadCorrigido,
  payloadAjusteConfirmado,
  podeCorrigir,
  rascunhoInicial,
  somaDestinos,
  tipoFormulario,
} from '../lib/estadoItem';

interface CorrigirPendenciaDialogProps {
  item: ItemOutboxVisivel | null;
  onFechar: () => void;
  onCorrigido: (item: ItemOutboxVisivel) => void;
}

type Rascunho = Record<string, string | boolean>;

const CLASSE_INPUT =
  'min-h-11 rounded-none border border-dashed border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

function texto(v: unknown): string {
  return v === null || v === undefined || v === '' ? '—' : String(v);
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
  const [rascunho, setRascunho] = useState<Rascunho>({});
  const [erro, setErro] = useState<string | null>(null);
  const [campoErro, setCampoErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setRascunho(item ? rascunhoInicial(item) : {});
    setErro(null);
    setCampoErro(null);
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
  const tipo = item ? tipoFormulario(item) : 'generico';
  const idErro = `${idBase}-erro`;
  const payload = item?.payload;
  const camposGenericos = tipo === 'generico' && item ? camposEditaveis(payload) : [];
  const identificadores = item ? camposIdentificadores(payload) : [];
  const registro = (payload && typeof payload === 'object' && !Array.isArray(payload)
    ? (payload as Record<string, unknown>)
    : {});
  const ingredientes = ingredientesDe(payload);
  const destinos = destinosDe(payload);
  const sugereEntrada = item?.erro?.codigo === 'ESTOQUE_INSUFICIENTE';

  const mudar = (chave: string, valor: string | boolean) => {
    setRascunho((r) => ({ ...r, [chave]: valor }));
    if (campoErro === chave) { setErro(null); setCampoErro(null); }
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    const r = montarPayloadCorrigido(item, rascunho);
    if (!r.ok) {
      setErro(r.erro);
      setCampoErro(r.campo ?? null);
      return;
    }
    setSalvando(true);
    setErro(null);
    setCampoErro(null);
    try {
      await corrigir(item.id, r.payload);
      onCorrigido(item);
    } catch (falha) {
      setErro(falha instanceof Error && falha.message ? falha.message : 'Não foi possível salvar a correção.');
    } finally {
      setSalvando(false);
    }
  };

  const campoNumero = (chave: string, rotulo: string, inteiro = false) => {
    const id = `${idBase}-${chave}`;
    const comErro = campoErro === chave;
    return (
      <div key={chave} className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-medium">{rotulo}</label>
        <input
          id={id}
          type="text"
          inputMode={inteiro ? 'numeric' : 'decimal'}
          aria-describedby={comErro ? idErro : undefined}
          aria-invalid={comErro ? true : undefined}
          className={CLASSE_INPUT}
          value={String(rascunho[chave] ?? '')}
          onChange={(ev) => mudar(chave, ev.target.value)}
        />
        {comErro && erro && <p id={idErro} role="alert" className="text-sm text-destructive">{erro}</p>}
      </div>
    );
  };

  const somenteLeitura = (pares: Array<[string, unknown]>) =>
    pares.length > 0 && (
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {pares.map(([chave, valor]) => (
          <React.Fragment key={chave}>
            <dt className="text-muted-foreground">{chave}</dt>
            <dd className="break-all text-foreground">{texto(valor)}</dd>
          </React.Fragment>
        ))}
      </dl>
    );

  const leituraBatida: Array<[string, unknown]> = [
    ['Nome da batida', registro.batch_name],
    ['Data', registro.batch_date],
    ['Custo total', registro.total_cost],
    ['Observações', registro.notes],
  ];
  const leituraTransferencia: Array<[string, unknown]> = [
    ['Origem', registro.pasture_origem_nome ?? registro.pasture_origem_id],
    ['Tipo', registro.tipo],
    ['Lote de origem', registro.lote_origem_nome],
  ];

  const aplicarComBaseAtual = async () => {
    if (!item || !conflito || typeof atual !== 'number') return;
    setSalvando(true);
    setErro(null);
    try {
      // Mesma regra do formulário do lote (#34): o ajuste confirmado é um saldo absoluto
      // e não pode passar por cima de morte/nascimento/transferência ainda na fila.
      const pendentes = await efeitosPendentes({ incluirBloqueados: true });
      if (pendentes.some((e) => e.itemId !== item.id && mexeNasCabecasDoLote(e, loteId))) {
        setErro(
          'Este lote tem lançamentos aguardando envio (morte, nascimento, transferência ou outro ajuste). ' +
            'Espere o envio terminar (ou resolva em Pendências) e confirme o ajuste depois.',
        );
        return;
      }
      await corrigir(item.id, payloadAjusteConfirmado(conflito.payload, atual));
      onCorrigido(item);
    } catch (falha) {
      setErro(falha instanceof Error && falha.message ? falha.message : 'Não foi possível salvar a correção.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open={item !== null} onOpenChange={(aberto) => { if (!aberto) onFechar(); }}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto rounded-none">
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
            {sugereEntrada && (
              <p className="text-sm text-foreground">
                Falta estoque de algum ingrediente. Se o estoque físico está certo, registre uma{' '}
                <Link to={ROTA_ENTRADA_ESTOQUE} className="font-medium text-signal underline">
                  Entrada de estoque
                </Link>{' '}
                e depois use "Tentar de novo"; ou reduza as quantidades abaixo.
              </p>
            )}

            {tipo === 'batida' && (
              <>
                {somenteLeitura(leituraBatida)}
                <fieldset className="flex flex-col gap-3">
                  <legend className="text-sm font-medium">Ingredientes usados (kg)</legend>
                  {ingredientes.map((_ing, i) =>
                    campoNumero(`ing.${i}`, `Ingrediente ${i + 1} (kg)`),
                  )}
                </fieldset>
                {campoNumero('bags_produced', 'Sacos produzidos', true)}
                {campoNumero('bag_weight_kg', 'Peso do saco (kg)')}
              </>
            )}

            {tipo === 'transferencia' && (
              <>
                {somenteLeitura(leituraTransferencia)}
                {destinos.length > 0 ? (
                  <fieldset className="flex flex-col gap-3">
                    <legend className="text-sm font-medium">Quantidade por destino (animais)</legend>
                    {destinos.map((d, i) =>
                      campoNumero(`dest.${i}`, `${d.pasture_destino_nome || `Destino ${i + 1}`} (animais)`, true),
                    )}
                    <p className="text-sm text-foreground" aria-live="polite">
                      Total: <strong>{somaDestinos(payload, rascunho)}</strong> animais
                    </p>
                  </fieldset>
                ) : (
                  campoNumero('quantidade_total', 'Quantidade total (animais)', true)
                )}
              </>
            )}

            {tipo === 'generico' &&
              camposGenericos.map(([chave, valorOriginal]) => {
                const id = `${idBase}-${chave}`;
                if (typeof valorOriginal === 'boolean') {
                  return (
                    <label key={chave} htmlFor={id} className="flex min-h-11 items-center gap-3 text-sm font-medium">
                      <input
                        id={id}
                        type="checkbox"
                        className="size-5 accent-primary"
                        checked={Boolean(rascunho[chave])}
                        onChange={(ev) => mudar(chave, ev.target.checked)}
                      />
                      {chave}
                    </label>
                  );
                }
                const comErro = campoErro === chave;
                return (
                  <div key={chave} className="flex flex-col gap-1.5">
                    <label htmlFor={id} className="text-sm font-medium">{chave}</label>
                    <input
                      id={id}
                      type="text"
                      inputMode={typeof valorOriginal === 'number' ? 'decimal' : undefined}
                      aria-describedby={comErro ? idErro : undefined}
                      aria-invalid={comErro ? true : undefined}
                      className={CLASSE_INPUT}
                      value={String(rascunho[chave] ?? '')}
                      onChange={(ev) => mudar(chave, ev.target.value)}
                    />
                    {comErro && erro && <p id={idErro} role="alert" className="text-sm text-destructive">{erro}</p>}
                  </div>
                );
              })}

            {identificadores.length > 0 && (
              <details className="text-sm">
                <summary className="min-h-11 cursor-pointer py-2 text-muted-foreground">
                  Identificadores (somente leitura)
                </summary>
                {somenteLeitura(identificadores)}
              </details>
            )}

            {erro && !campoErro && (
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
