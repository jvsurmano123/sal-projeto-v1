import { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CATEGORIAS_ANIMAIS } from '@/entities/lots/campos';
import type { Retiro } from '@/types';
import { SITUACOES_ENTRADA, type EntradaPlanejada, type SistemaTerminacao, type SituacaoEntrada } from '../types';
import type { PlanoTatico } from '../hooks/usePlanoTatico';
import { arrobasTotais, cabecasEfetivas, dataDeSaida, dataEfetivaDeEntrada } from '../lib/planoTatico';
import { BotaoAcao } from './BotaoAcao';
import { ConfirmarAcao } from './ConfirmarAcao';
import { DialogoRealizada } from './DialogoRealizada';
import { EstadoVazio } from './EstadoVazio';
import { FormularioEntrada } from './FormularioEntrada';
import { MOTIVO_SEM_INTERNET, comAviso } from './avisar';
import { formatarDia, formatarInteiro } from './formatar';

interface ListaDeEntradasProps {
  entradas: EntradaPlanejada[];
  sistemas: SistemaTerminacao[];
  retiros: Retiro[];
  /** Papel pode editar (admin/controller). Sem isso, nenhum botão de escrita aparece. */
  podeEditar: boolean;
  /** Pode editar agora (com internet). */
  escritaLiberada: boolean;
  actions: PlanoTatico['actions'];
}

const ROTULO_SITUACAO = Object.fromEntries(SITUACOES_ENTRADA.map((s) => [s.value, s.label])) as Record<SituacaoEntrada, string>;
const ROTULO_CATEGORIA = Object.fromEntries(CATEGORIAS_ANIMAIS.map((c) => [c.value, c.label]));

const CLASSE_SITUACAO: Record<SituacaoEntrada, string> = {
  planejada: 'border-border bg-background text-foreground',
  realizada: 'border-transparent bg-signal/15 text-foreground',
  cancelada: 'border-transparent bg-muted text-muted-foreground line-through',
};

type Confirmacao = { tipo: 'apagar' | 'cancelar'; entrada: EntradaPlanejada } | null;

export function ListaDeEntradas({ entradas, sistemas, retiros, podeEditar, escritaLiberada, actions }: ListaDeEntradasProps) {
  const [formAberto, setFormAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<EntradaPlanejada | null>(null);
  const [realizando, setRealizando] = useState<EntradaPlanejada | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao>(null);

  const nomes = useMemo(() => new Map(sistemas.map((s) => [s.id, s.nome])), [sistemas]);
  const retirosPorId = useMemo(() => new Map(retiros.map((r) => [r.id, r.name])), [retiros]);
  const motivo = escritaLiberada ? undefined : MOTIVO_SEM_INTERNET;
  const temSistemaAtivo = sistemas.some((s) => s.ativo);

  const novaEntrada = () => {
    setEmEdicao(null);
    setFormAberto(true);
  };

  const botaoNova = podeEditar ? (
    <Button
      onClick={novaEntrada}
      disabled={!escritaLiberada || !temSistemaAtivo}
      title={motivo ?? (temSistemaAtivo ? undefined : 'Cadastre ou reative um sistema de terminação antes.')}
      className="rounded-none bg-signal text-signal-foreground hover:bg-signal/90"
    >
      <Plus /> Nova entrada
    </Button>
  ) : null;

  return (
    <section aria-labelledby="titulo-entradas" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="titulo-entradas" className="font-display text-xl font-bold text-foreground">
            Entradas planejadas
          </h2>
          <p className="font-body text-sm text-muted-foreground">
            Realizadas contam com a data e as cabeças reais; canceladas ficam registradas, mas fora das contas.
          </p>
        </div>
        {entradas.length > 0 && botaoNova}
      </div>

      {entradas.length === 0 ? (
        <EstadoVazio
          titulo="Nenhuma entrada no plano ainda"
          descricao={
            podeEditar
              ? 'Lance quantas cabeças vão fechar em cada sistema de terminação e quando.'
              : 'Quando o admin ou o consultor lançar o plano, as entradas aparecem aqui.'
          }
          acao={botaoNova}
        />
      ) : (
        <div className="border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="font-medium text-foreground">Sistema</TableHead>
                <TableHead scope="col" className="font-medium text-foreground">Situação</TableHead>
                <TableHead scope="col" className="font-medium text-foreground">Entrada</TableHead>
                <TableHead scope="col" className="text-right font-medium text-foreground">Dias</TableHead>
                <TableHead scope="col" className="font-medium text-foreground">Saída para abate</TableHead>
                <TableHead scope="col" className="text-right font-medium text-foreground">Cabeças</TableHead>
                {podeEditar && <TableHead scope="col" className="text-right font-medium text-foreground">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {entradas.map((e) => {
                const realizada = e.situacao === 'realizada';
                const cancelada = e.situacao === 'cancelada';
                const arrobas = arrobasTotais(e);
                const detalhes = [
                  e.retiro_id ? retirosPorId.get(e.retiro_id) ?? 'Retiro' : null,
                  e.categoria ? ROTULO_CATEGORIA[e.categoria] ?? e.categoria : null,
                  e.sexo === 'macho' ? 'Macho' : e.sexo === 'femea' ? 'Fêmea' : null,
                  arrobas != null ? `${formatarInteiro(arrobas)} @ previstas` : null,
                ].filter(Boolean);
                return (
                  <TableRow key={e.id} data-entrada={e.id} className={cancelada ? 'text-muted-foreground' : undefined}>
                    <TableCell className="align-top">
                      <span className="font-medium text-foreground">{nomes.get(e.sistema_id) ?? 'Sistema sem cadastro'}</span>
                      {detalhes.length > 0 && <p className="text-xs text-muted-foreground">{detalhes.join(' · ')}</p>}
                      {e.observacao && <p className="max-w-[18rem] truncate text-xs text-muted-foreground" title={e.observacao}>{e.observacao}</p>}
                    </TableCell>
                    <TableCell className="align-top">
                      <Badge variant="outline" className={CLASSE_SITUACAO[e.situacao]}>
                        {ROTULO_SITUACAO[e.situacao]}
                      </Badge>
                    </TableCell>
                    <TableCell className="align-top tabular-nums">
                      {formatarDia(dataEfetivaDeEntrada(e))}
                      {realizada && e.data_entrada_real && e.data_entrada_real !== e.data_entrada && (
                        <p className="text-xs text-muted-foreground">planejada {formatarDia(e.data_entrada)}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-right align-top tabular-nums">{formatarInteiro(e.dias)}</TableCell>
                    <TableCell className="align-top tabular-nums">{formatarDia(dataDeSaida(e))}</TableCell>
                    <TableCell className="text-right align-top tabular-nums">
                      {formatarInteiro(cabecasEfetivas(e))}
                      {realizada && e.cabecas_reais != null && e.cabecas_reais !== e.cabecas && (
                        <p className="text-xs text-muted-foreground">planejadas {formatarInteiro(e.cabecas)}</p>
                      )}
                    </TableCell>
                    {podeEditar && (
                      <TableCell className="text-right align-top">
                        <div className="flex justify-end gap-1">
                          <BotaoAcao rotulo="Editar" motivo={motivo} onClick={() => { setEmEdicao(e); setFormAberto(true); }}>
                            <Pencil />
                          </BotaoAcao>
                          {e.situacao === 'planejada' && (
                            <>
                              <BotaoAcao rotulo="Marcar realizada" motivo={motivo} onClick={() => setRealizando(e)}>
                                <CheckCircle2 />
                              </BotaoAcao>
                              <BotaoAcao rotulo="Cancelar entrada" motivo={motivo} onClick={() => setConfirmacao({ tipo: 'cancelar', entrada: e })}>
                                <Ban />
                              </BotaoAcao>
                            </>
                          )}
                          {e.situacao !== 'planejada' && (
                            <BotaoAcao
                              rotulo="Voltar para planejada"
                              motivo={motivo}
                              onClick={() => void comAviso(() => actions.voltarParaPlanejada(e.id), 'Entrada voltou para planejada.').catch(() => {})}
                            >
                              <Undo2 />
                            </BotaoAcao>
                          )}
                          <BotaoAcao rotulo="Apagar entrada" motivo={motivo} destrutiva onClick={() => setConfirmacao({ tipo: 'apagar', entrada: e })}>
                            <Trash2 />
                          </BotaoAcao>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {podeEditar && (
        <>
          <FormularioEntrada
            aberto={formAberto}
            onAbertoChange={(v) => {
              setFormAberto(v);
              if (!v) setEmEdicao(null);
            }}
            entrada={emEdicao}
            sistemas={sistemas}
            retiros={retiros}
            onSalvar={(dados, idNovo) =>
              emEdicao
                ? comAviso(() => actions.atualizarEntrada(emEdicao.id, dados), 'Entrada atualizada.')
                : comAviso(() => actions.criarEntrada(dados, idNovo), 'Entrada lançada no plano.')
            }
          />
          <DialogoRealizada
            entrada={realizando}
            onFechar={() => setRealizando(null)}
            onConfirmar={(data, cabecas) =>
              comAviso(() => actions.marcarRealizada(realizando!.id, data, cabecas), 'Entrada marcada como realizada.')
            }
          />
          <ConfirmarAcao
            aberto={confirmacao != null}
            onAbertoChange={(v) => !v && setConfirmacao(null)}
            titulo={confirmacao?.tipo === 'apagar' ? 'Apagar esta entrada?' : 'Cancelar esta entrada?'}
            descricao={
              confirmacao?.tipo === 'apagar'
                ? 'A entrada some do plano de vez. Para tirá-la das contas e manter o registro, use Cancelar.'
                : 'A entrada sai das contas do cronograma, mas continua registrada no plano.'
            }
            rotuloConfirmar={confirmacao?.tipo === 'apagar' ? 'Apagar' : 'Cancelar entrada'}
            destrutiva={confirmacao?.tipo === 'apagar'}
            onConfirmar={async () => {
              if (!confirmacao) return;
              const { tipo, entrada } = confirmacao;
              if (tipo === 'apagar') await comAviso(() => actions.apagarEntrada(entrada.id), 'Entrada apagada.');
              else await comAviso(() => actions.cancelarEntrada(entrada.id), 'Entrada cancelada.');
            }}
          />
        </>
      )}
    </section>
  );
}
