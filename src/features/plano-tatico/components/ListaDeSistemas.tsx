import { useMemo, useState } from 'react';
import { Pencil, Plus, Power, PowerOff, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { EntradaPlanejada, SistemaTerminacao } from '../types';
import type { PlanoTatico } from '../hooks/usePlanoTatico';
import { BotaoAcao } from './BotaoAcao';
import { ConfirmarAcao } from './ConfirmarAcao';
import { EstadoVazio } from './EstadoVazio';
import { FormularioSistema } from './FormularioSistema';
import { MOTIVO_SEM_INTERNET, comAviso } from './avisar';
import { formatarInteiro } from './formatar';

interface ListaDeSistemasProps {
  sistemas: SistemaTerminacao[];
  entradas: EntradaPlanejada[];
  podeEditar: boolean;
  escritaLiberada: boolean;
  actions: PlanoTatico['actions'];
}

export function ListaDeSistemas({ sistemas, entradas, podeEditar, escritaLiberada, actions }: ListaDeSistemasProps) {
  const [formAberto, setFormAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<SistemaTerminacao | null>(null);
  const [apagando, setApagando] = useState<SistemaTerminacao | null>(null);

  const entradasPorSistema = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entradas) m.set(e.sistema_id, (m.get(e.sistema_id) ?? 0) + 1);
    return m;
  }, [entradas]);
  const motivo = escritaLiberada ? undefined : MOTIVO_SEM_INTERNET;

  const botaoNovo = podeEditar ? (
    <Button
      onClick={() => { setEmEdicao(null); setFormAberto(true); }}
      disabled={!escritaLiberada}
      title={motivo}
      className="rounded-none bg-signal text-signal-foreground hover:bg-signal/90"
    >
      <Plus /> Novo sistema
    </Button>
  ) : null;

  return (
    <section aria-labelledby="titulo-sistemas" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 id="titulo-sistemas" className="font-display text-xl font-bold text-foreground">
            Sistemas de terminação
          </h2>
          <p className="font-body text-sm text-muted-foreground">
            Desative o sistema que não usa mais: as entradas antigas continuam no plano.
          </p>
        </div>
        {sistemas.length > 0 && botaoNovo}
      </div>

      {sistemas.length === 0 ? (
        <EstadoVazio
          titulo="Nenhum sistema de terminação"
          descricao="Cadastre os sistemas que a fazenda usa (confinamento, semiconfinamento, sequestro, terminação a pasto…)."
          acao={botaoNovo}
        />
      ) : (
        <div className="border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="font-medium text-foreground">Nome</TableHead>
                <TableHead scope="col" className="text-right font-medium text-foreground">Dias padrão</TableHead>
                <TableHead scope="col" className="text-right font-medium text-foreground">Capacidade</TableHead>
                <TableHead scope="col" className="font-medium text-foreground">Situação</TableHead>
                <TableHead scope="col" className="text-right font-medium text-foreground">Entradas</TableHead>
                {podeEditar && <TableHead scope="col" className="text-right font-medium text-foreground">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sistemas.map((s) => (
                <TableRow key={s.id} data-sistema={s.id} className={s.ativo ? undefined : 'text-muted-foreground'}>
                  <TableCell className="font-medium text-foreground">{s.nome}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.dias_padrao != null ? formatarInteiro(s.dias_padrao) : '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.capacidade != null ? `${formatarInteiro(s.capacidade)} cab.` : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={s.ativo ? 'border-border bg-background text-foreground' : 'border-transparent bg-muted text-muted-foreground'}
                    >
                      {s.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatarInteiro(entradasPorSistema.get(s.id) ?? 0)}</TableCell>
                  {podeEditar && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <BotaoAcao rotulo="Editar sistema" motivo={motivo} onClick={() => { setEmEdicao(s); setFormAberto(true); }}>
                          <Pencil />
                        </BotaoAcao>
                        {s.ativo ? (
                          <BotaoAcao
                            rotulo="Desativar sistema"
                            motivo={motivo}
                            onClick={() => void comAviso(() => actions.definirSistemaAtivo(s.id, false), `${s.nome} desativado.`).catch(() => {})}
                          >
                            <PowerOff />
                          </BotaoAcao>
                        ) : (
                          <BotaoAcao
                            rotulo="Reativar sistema"
                            motivo={motivo}
                            onClick={() => void comAviso(() => actions.definirSistemaAtivo(s.id, true), `${s.nome} reativado.`).catch(() => {})}
                          >
                            <Power />
                          </BotaoAcao>
                        )}
                        <BotaoAcao rotulo="Apagar sistema" motivo={motivo} destrutiva onClick={() => setApagando(s)}>
                          <Trash2 />
                        </BotaoAcao>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {podeEditar && (
        <>
          <FormularioSistema
            aberto={formAberto}
            onAbertoChange={(v) => {
              setFormAberto(v);
              if (!v) setEmEdicao(null);
            }}
            sistema={emEdicao}
            onSalvar={(dados, idNovo) =>
              emEdicao
                ? comAviso(() => actions.atualizarSistema(emEdicao.id, dados), 'Sistema atualizado.')
                : comAviso(() => actions.criarSistema(dados, idNovo), 'Sistema cadastrado.')
            }
          />
          <ConfirmarAcao
            aberto={apagando != null}
            onAbertoChange={(v) => !v && setApagando(null)}
            titulo={`Apagar ${apagando?.nome ?? 'o sistema'}?`}
            descricao="Só dá para apagar um sistema que nunca foi usado. Se ele já tem entradas, desative em vez de apagar."
            rotuloConfirmar="Apagar"
            destrutiva
            onConfirmar={async () => {
              if (!apagando) return;
              await comAviso(() => actions.apagarSistema(apagando.id), 'Sistema apagado.');
            }}
          />
        </>
      )}
    </section>
  );
}
