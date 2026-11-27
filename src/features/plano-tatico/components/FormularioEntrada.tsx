import React, { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CATEGORIAS_ANIMAIS, OPCAO_NENHUM, SEXOS_ANIMAIS, idOuNulo, textoOuNulo } from '@/entities/lots/campos';
import type { Retiro } from '@/types';
import type { EntradaPlanejada, SistemaTerminacao } from '../types';
import type { DadosEntrada } from '../services/planoTaticoService';
import { arrobasPorCabeca, pesoDeSaidaPrevisto, somarDias } from '../lib/planoTatico';
import { CABECAS_MAXIMO, DIAS_MAXIMO } from '../lib/limites';
import { Campo } from './Campo';
import {
  ehDiaValido,
  formatarDia,
  formatarInteiro,
  formatarUmaCasa,
  hojeLocal,
  lerDecimalPositivo,
  lerInteiroPositivo,
} from './formatar';

interface FormularioEntradaProps {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  /** Entrada em edição; `null` = nova. */
  entrada: EntradaPlanejada | null;
  /** Todos os sistemas da fazenda (a lista mostra os ativos e o da entrada em edição). */
  sistemas: SistemaTerminacao[];
  retiros: Retiro[];
  /** Se lançar erro, o formulário fica aberto (quem chama mostra o erro). */
  /** `idNovo`: id da entrada nova, o mesmo em todo reenvio deste formulário (não duplica). */
  onSalvar: (dados: DadosEntrada, idNovo: string) => Promise<void>;
}

interface Formulario {
  data_entrada: string;
  sistema_id: string;
  cabecas: string;
  dias: string;
  retiro_id: string;
  categoria: string;
  sexo: string;
  peso_entrada_kg: string;
  gmd_kg: string;
  observacao: string;
}

type Erros = Partial<Record<keyof Formulario, string>>;

function formularioDe(entrada: EntradaPlanejada | null): Formulario {
  return {
    data_entrada: entrada?.data_entrada ?? hojeLocal(),
    sistema_id: entrada?.sistema_id ?? '',
    cabecas: entrada ? String(entrada.cabecas) : '',
    dias: entrada ? String(entrada.dias) : '',
    retiro_id: entrada?.retiro_id ?? OPCAO_NENHUM,
    categoria: entrada?.categoria ?? OPCAO_NENHUM,
    sexo: entrada?.sexo ?? OPCAO_NENHUM,
    peso_entrada_kg: entrada?.peso_entrada_kg != null ? String(entrada.peso_entrada_kg).replace('.', ',') : '',
    gmd_kg: entrada?.gmd_kg != null ? String(entrada.gmd_kg).replace('.', ',') : '',
    observacao: entrada?.observacao ?? '',
  };
}

/** Valida e monta o que vai para o banco; ou devolve os erros por campo. */
function validar(f: Formulario): { dados: DadosEntrada } | { erros: Erros } {
  const erros: Erros = {};
  if (!ehDiaValido(f.data_entrada)) erros.data_entrada = 'Informe a data de entrada (ano de 2000 a 2100).';
  if (!f.sistema_id) erros.sistema_id = 'Escolha o sistema de terminação.';
  const cabecas = lerInteiroPositivo(f.cabecas);
  if (cabecas == null) erros.cabecas = 'Informe as cabeças (número inteiro de 1 a 1.000.000).';
  const dias = lerInteiroPositivo(f.dias, DIAS_MAXIMO);
  if (dias == null) erros.dias = 'Informe os dias de terminação (número inteiro de 1 a 1.000).';
  const peso = lerDecimalPositivo(f.peso_entrada_kg);
  if (peso === null) erros.peso_entrada_kg = 'Peso inválido: use um número maior que zero.';
  const gmd = lerDecimalPositivo(f.gmd_kg);
  if (gmd === null) erros.gmd_kg = 'GMD inválido: use um número maior que zero.';
  if (Object.keys(erros).length > 0) return { erros };
  const sexo = idOuNulo(f.sexo);
  return {
    dados: {
      data_entrada: f.data_entrada,
      sistema_id: f.sistema_id,
      cabecas: cabecas!,
      dias: dias!,
      retiro_id: idOuNulo(f.retiro_id),
      categoria: idOuNulo(f.categoria),
      sexo: sexo === 'macho' || sexo === 'femea' ? sexo : null,
      peso_entrada_kg: peso ?? null,
      gmd_kg: gmd ?? null,
      observacao: textoOuNulo(f.observacao),
    },
  };
}

export function FormularioEntrada({ aberto, onAbertoChange, entrada, sistemas, retiros, onSalvar }: FormularioEntradaProps) {
  const [form, setForm] = useState<Formulario>(() => formularioDe(entrada));
  const [erros, setErros] = useState<Erros>({});
  const [salvando, setSalvando] = useState(false);
  const [idNovo, setIdNovo] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (aberto) {
      setForm(formularioDe(entrada));
      setErros({});
      setIdNovo(crypto.randomUUID());
    }
  }, [aberto, entrada]);

  const opcoesDeSistema = useMemo(
    () => sistemas.filter((s) => s.ativo || s.id === entrada?.sistema_id),
    [sistemas, entrada?.sistema_id],
  );

  const mudar = (campo: keyof Formulario) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const valor = e.target.value;
    setForm((f) => ({ ...f, [campo]: valor }));
  };

  const escolherSistema = (id: string) => {
    const sistema = sistemas.find((s) => s.id === id);
    setForm((f) => ({
      ...f,
      sistema_id: id,
      // Dias padrão do sistema, quando houver (dá para alterar depois).
      dias: sistema?.dias_padrao != null ? String(sistema.dias_padrao) : f.dias,
    }));
  };

  // Cálculos ao vivo (mesmas regras do cronograma).
  const dias = lerInteiroPositivo(form.dias, DIAS_MAXIMO);
  const saida = ehDiaValido(form.data_entrada) && dias != null ? somarDias(form.data_entrada, dias) : null;
  const cabecas = lerInteiroPositivo(form.cabecas);
  const peso = lerDecimalPositivo(form.peso_entrada_kg);
  const gmd = lerDecimalPositivo(form.gmd_kg);
  const previsao =
    dias != null && peso != null && gmd != null
      ? { peso_entrada_kg: peso, gmd_kg: gmd, dias }
      : null;
  const pesoSaida = previsao ? pesoDeSaidaPrevisto(previsao) : null;
  const arrobas = previsao ? arrobasPorCabeca(previsao) : null;

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = validar(form);
    if ('erros' in r) {
      setErros(r.erros);
      return;
    }
    setErros({});
    setSalvando(true);
    try {
      await onSalvar(r.dados, idNovo);
      onAbertoChange(false);
    } catch {
      /* a página mostra o erro; o formulário fica aberto */
    } finally {
      setSalvando(false);
    }
  };

  const descritoPor = (campo: keyof Formulario) => (erros[campo] ? `entrada-${campo}-erro` : undefined);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !salvando && onAbertoChange(v)}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-none p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold text-foreground">
            {entrada ? 'Editar entrada planejada' : 'Nova entrada planejada'}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            A saída para abate é a data de entrada mais os dias de terminação.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvar} noValidate className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo id="entrada-data_entrada" rotulo="Data de entrada" erro={erros.data_entrada}>
              <Input
                id="entrada-data_entrada"
                type="date"
                min="2000-01-01"
                max="2100-12-31"
                value={form.data_entrada}
                onChange={mudar('data_entrada')}
                aria-invalid={!!erros.data_entrada}
                aria-describedby={descritoPor('data_entrada')}
                className="rounded-none"
              />
            </Campo>
            <Campo id="entrada-sistema_id" rotulo="Sistema de terminação" erro={erros.sistema_id}>
              <Select value={form.sistema_id || undefined} onValueChange={escolherSistema}>
                <SelectTrigger
                  id="entrada-sistema_id"
                  className="w-full rounded-none"
                  aria-invalid={!!erros.sistema_id}
                  aria-describedby={descritoPor('sistema_id')}
                >
                  <SelectValue placeholder="Escolha o sistema" />
                </SelectTrigger>
                <SelectContent>
                  {opcoesDeSistema.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.nome}
                      {!s.ativo ? ' (inativo)' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id="entrada-cabecas" rotulo="Cabeças" erro={erros.cabecas}>
              <Input
                id="entrada-cabecas"
                type="number"
                inputMode="numeric"
                min={1}
                max={CABECAS_MAXIMO}
                step={1}
                value={form.cabecas}
                onChange={mudar('cabecas')}
                aria-invalid={!!erros.cabecas}
                aria-describedby={descritoPor('cabecas')}
                className="rounded-none"
              />
            </Campo>
            <Campo id="entrada-dias" rotulo="Dias de terminação" erro={erros.dias}>
              <Input
                id="entrada-dias"
                type="number"
                inputMode="numeric"
                min={1}
                max={DIAS_MAXIMO}
                step={1}
                value={form.dias}
                onChange={mudar('dias')}
                aria-invalid={!!erros.dias}
                aria-describedby={descritoPor('dias')}
                className="rounded-none"
              />
            </Campo>
          </div>

          <div
            aria-live="polite"
            className="border border-border bg-secondary px-4 py-3 font-body text-sm text-foreground"
          >
            {saida ? (
              <p>
                Saída para abate: <strong data-testid="saida-calculada">{formatarDia(saida)}</strong>
              </p>
            ) : (
              <p className="text-muted-foreground">Preencha a data de entrada e os dias para ver a saída para abate.</p>
            )}
            {pesoSaida != null && arrobas != null && (
              <p className="mt-1">
                Peso de saída previsto: <strong>{formatarInteiro(pesoSaida)} kg/cab</strong> ·{' '}
                <strong>{formatarUmaCasa(arrobas)} @/cab</strong>
                {cabecas != null && (
                  <>
                    {' '}· <strong>{formatarInteiro(arrobas * cabecas)} @</strong> no total
                  </>
                )}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Campo id="entrada-retiro_id" rotulo="Retiro (opcional)">
              <Select value={form.retiro_id} onValueChange={(v) => setForm((f) => ({ ...f, retiro_id: v }))}>
                <SelectTrigger id="entrada-retiro_id" className="w-full rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={OPCAO_NENHUM}>Nenhum</SelectItem>
                  {retiros.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id="entrada-categoria" rotulo="Categoria (opcional)">
              <Select value={form.categoria} onValueChange={(v) => setForm((f) => ({ ...f, categoria: v }))}>
                <SelectTrigger id="entrada-categoria" className="w-full rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={OPCAO_NENHUM}>Nenhuma</SelectItem>
                  {CATEGORIAS_ANIMAIS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo id="entrada-sexo" rotulo="Sexo (opcional)">
              <Select value={form.sexo} onValueChange={(v) => setForm((f) => ({ ...f, sexo: v }))}>
                <SelectTrigger id="entrada-sexo" className="w-full rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={OPCAO_NENHUM}>Não informado</SelectItem>
                  {SEXOS_ANIMAIS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo id="entrada-peso_entrada_kg" rotulo="Peso médio de entrada (kg)" erro={erros.peso_entrada_kg}>
              <Input
                id="entrada-peso_entrada_kg"
                inputMode="decimal"
                value={form.peso_entrada_kg}
                onChange={mudar('peso_entrada_kg')}
                aria-invalid={!!erros.peso_entrada_kg}
                aria-describedby={descritoPor('peso_entrada_kg')}
                className="rounded-none"
              />
            </Campo>
            <Campo id="entrada-gmd_kg" rotulo="GMD esperado (kg/dia)" erro={erros.gmd_kg}>
              <Input
                id="entrada-gmd_kg"
                inputMode="decimal"
                value={form.gmd_kg}
                onChange={mudar('gmd_kg')}
                aria-invalid={!!erros.gmd_kg}
                aria-describedby={descritoPor('gmd_kg')}
                className="rounded-none"
              />
            </Campo>
          </div>

          <Campo id="entrada-observacao" rotulo="Observação (opcional)">
            <Textarea
              id="entrada-observacao"
              value={form.observacao}
              onChange={mudar('observacao')}
              rows={3}
              className="rounded-none"
            />
          </Campo>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="rounded-none" disabled={salvando} onClick={() => onAbertoChange(false)}>
              Voltar
            </Button>
            <Button type="submit" className="rounded-none bg-signal text-signal-foreground hover:bg-signal/90" disabled={salvando}>
              {salvando && <Loader2 className="animate-spin" />}
              Salvar entrada
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
