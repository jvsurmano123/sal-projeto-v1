import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarRange, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { EntradaPlanejada, MesDoCronograma, SistemaTerminacao } from '../types';
import { cronogramaMensal, deslocarMes } from '../lib/planoTatico';
import { formatarInteiro, formatarMes, mesAtualLocal } from './formatar';
import { EstadoVazio } from './EstadoVazio';

const MESES_NA_TELA = 12;
const TODOS = 'todos';

interface CronogramaDeAbatesProps {
  entradas: EntradaPlanejada[];
  sistemas: SistemaTerminacao[];
  /** Primeiro mês mostrado (AAAA-MM). Padrão: o mês atual. */
  mesInicial?: string;
}

/** Texto do alerta: "Confinamento: pico 1.200 × capacidade 1.000 cab." por sistema acima da capacidade. */
function alertasDoMes(mes: MesDoCronograma, nomeDe: (id: string) => string): string[] {
  return Object.entries(mes.porSistema)
    .filter(([, n]) => n.acimaDaCapacidade)
    .map(([id, n]) => `${nomeDe(id)}: pico ${formatarInteiro(n.pico)} × capacidade ${formatarInteiro(n.capacidade ?? 0)} cab.`);
}

export function CronogramaDeAbates({ entradas, sistemas, mesInicial }: CronogramaDeAbatesProps) {
  const mesDeHoje = mesAtualLocal();
  const [inicio, setInicio] = useState(mesInicial ?? mesDeHoje);
  const [filtro, setFiltro] = useState<string>(TODOS);
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(new Set());

  const nomes = useMemo(() => new Map(sistemas.map((s) => [s.id, s.nome])), [sistemas]);
  const nomeDe = (id: string) => nomes.get(id) ?? 'Sistema sem cadastro';

  const meses = useMemo(
    () =>
      cronogramaMensal({
        entradas,
        sistemas,
        inicio,
        meses: MESES_NA_TELA,
        sistemaId: filtro === TODOS ? null : filtro,
      }),
    [entradas, sistemas, inicio, filtro],
  );

  const totais = useMemo(
    () => meses.reduce((t, m) => ({ entram: t.entram + m.entram, saem: t.saem + m.saem }), { entram: 0, saem: 0 }),
    [meses],
  );

  const alternar = (mes: string) =>
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(mes)) novo.delete(mes);
      else novo.add(mes);
      return novo;
    });

  if (entradas.length === 0) {
    return (
      <EstadoVazio
        titulo="Nenhuma entrada no plano ainda"
        descricao="Lance as entradas planejadas na aba Entradas para ver o cronograma de abates mês a mês."
      />
    );
  }

  const fim = deslocarMes(inicio, MESES_NA_TELA - 1);
  const mesesAcima = meses.filter((m) => m.acimaDaCapacidade).length;

  return (
    <section aria-labelledby="titulo-cronograma" className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <h2 id="titulo-cronograma" className="font-display text-xl font-bold text-foreground">
            Cronograma de abates
          </h2>
          <p className="font-body text-sm text-muted-foreground">
            {formatarMes(inicio)} a {formatarMes(fim)} · Em terminação = cabeças no último dia do mês.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cronograma-sistema" className="text-sm font-medium text-foreground">
              Sistema
            </Label>
            <Select value={filtro} onValueChange={setFiltro}>
              <SelectTrigger id="cronograma-sistema" className="h-9 w-[200px] rounded-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos os sistemas</SelectItem>
                {sistemas.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.nome}
                    {!s.ativo ? ' (inativo)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="rounded-none"
              aria-label="Voltar 12 meses"
              title="Voltar 12 meses"
              onClick={() => setInicio((m) => deslocarMes(m, -MESES_NA_TELA))}
            >
              <ChevronLeft />
            </Button>
            {inicio !== mesDeHoje && (
              <Button variant="outline" className="rounded-none" onClick={() => setInicio(mesDeHoje)}>
                <CalendarRange /> Mês atual
              </Button>
            )}
            <Button
              variant="outline"
              size="icon"
              className="rounded-none"
              aria-label="Avançar 12 meses"
              title="Avançar 12 meses"
              onClick={() => setInicio((m) => deslocarMes(m, MESES_NA_TELA))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>

      {mesesAcima > 0 && (
        <p role="status" className="flex items-center gap-2 border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {mesesAcima === 1 ? '1 mês passa' : `${mesesAcima} meses passam`} da capacidade de algum sistema. É só um alerta: o plano
          continua valendo.
        </p>
      )}

      <div className="border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="font-medium text-foreground">Mês</TableHead>
              <TableHead scope="col" className="text-right font-medium text-foreground">Entram</TableHead>
              <TableHead scope="col" className="text-right font-medium text-foreground">Saem para abate</TableHead>
              <TableHead scope="col" className="text-right font-medium text-foreground">Em terminação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {meses.map((m) => {
              const ids = Object.keys(m.porSistema);
              const abrivel = ids.length > 0;
              const aberto = abrivel && abertos.has(m.mes);
              const alertas = alertasDoMes(m, nomeDe);
              return (
                <React.Fragment key={m.mes}>
                  <TableRow
                    data-mes={m.mes}
                    data-acima-da-capacidade={m.acimaDaCapacidade ? 'true' : undefined}
                    className={m.acimaDaCapacidade ? 'bg-destructive/10 hover:bg-destructive/15' : undefined}
                  >
                    <TableCell className="align-top">
                      {abrivel ? (
                        <button
                          type="button"
                          onClick={() => alternar(m.mes)}
                          aria-expanded={aberto}
                          aria-label={`${formatarMes(m.mes)}: ${aberto ? 'fechar' : 'abrir'} por sistema`}
                          className="inline-flex items-center gap-1 font-medium text-foreground hover:text-signal focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          {aberto ? <ChevronDown className="size-4" aria-hidden="true" /> : <ChevronRight className="size-4" aria-hidden="true" />}
                          {formatarMes(m.mes)}
                        </button>
                      ) : (
                        <span className="pl-5 font-medium text-foreground">{formatarMes(m.mes)}</span>
                      )}
                      {alertas.map((texto) => (
                        <p key={texto} className="mt-1 flex items-start gap-1 pl-5 text-xs text-destructive">
                          <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                          <span>Acima da capacidade — {texto}</span>
                        </p>
                      ))}
                    </TableCell>
                    <TableCell className="text-right align-top tabular-nums">{formatarInteiro(m.entram)}</TableCell>
                    <TableCell className="text-right align-top tabular-nums">{formatarInteiro(m.saem)}</TableCell>
                    <TableCell className="text-right align-top tabular-nums">{formatarInteiro(m.emTerminacao)}</TableCell>
                  </TableRow>
                  {aberto &&
                    ids.map((id) => {
                      const n = m.porSistema[id];
                      return (
                        <TableRow key={`${m.mes}-${id}`} data-sistema-do-mes={m.mes} className="bg-secondary/60 text-muted-foreground">
                          <TableCell className="pl-10">
                            <span className={n.acimaDaCapacidade ? 'text-destructive' : 'text-foreground'}>{nomeDe(id)}</span>
                            <span className="ml-2 text-xs">
                              pico {formatarInteiro(n.pico)}
                              {n.capacidade != null ? ` / capacidade ${formatarInteiro(n.capacidade)}` : ''}
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatarInteiro(n.entram)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatarInteiro(n.saem)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatarInteiro(n.emTerminacao)}</TableCell>
                        </TableRow>
                      );
                    })}
                </React.Fragment>
              );
            })}
          </TableBody>
          <TableFooter className="bg-secondary">
            <TableRow>
              <TableCell className="font-medium text-foreground">Total no período</TableCell>
              <TableCell className="text-right font-medium tabular-nums text-foreground">{formatarInteiro(totais.entram)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums text-foreground">{formatarInteiro(totais.saem)}</TableCell>
              <TableCell className="text-right text-muted-foreground">—</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </section>
  );
}
