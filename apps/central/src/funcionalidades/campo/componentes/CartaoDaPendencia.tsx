import type { ItemDaFila } from '@central/aplicacao';
import { motivoDaRejeicao } from '@central/dominio';
import { cn } from '@central/ui';
import { Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';
import { SeloDaFila } from './SeloDaFila.tsx';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

export const ERROS: Readonly<Record<string, string>> = {
  produto_pronto_insuficiente:
    'Não havia sacos prontos suficientes no estoque. Tente de novo depois da batida ou descarte.',
  saldo_insuficiente: 'O saldo não era suficiente. Tente de novo depois da entrada ou descarte.',
  retiro_fora_do_escopo: 'Esse retiro não é seu. Descarte e peça ao gerente.',
  acao_fora_do_perfil: 'Seu perfil não pode fazer esse lançamento. Descarte e peça ao gerente.',
  lancamento_invalido: 'O lançamento veio incompleto. Descarte e lance de novo.',
  fora_da_janela_do_campo: 'Este dia já saiu da janela de 62 dias do aparelho. Descarte e lance no dia de hoje.',
  reenvio_invalido: 'Esta recusa já foi reenviada ou não é mais sua. Descarte este item.',
  autor_fora_do_aparelho: 'Este lançamento foi feito em outro aparelho. Peça para a pessoa entrar neste aparelho.',
  autor_de_outra_fazenda: 'Este lançamento é de outra fazenda. Descarte e lance na fazenda certa.',
  vinculo_desativado:
    'O vínculo com esta fazenda foi desativado depois deste lançamento. Nada foi perdido: ele foi para a revisão.',
  lancamento_apos_desativacao:
    'Este lançamento é depois da desativação do vínculo. Descarte e lance com o vínculo ativo.',
};

const TEXTO_DO_CONFLITO =
  'Outro celular mexeu neste lote ao mesmo tempo. O gerente vai decidir. Não precisa lançar de novo.';

export type AcoesDoCartao = {
  readonly aoTentarDeNovo: () => void;
  readonly aoDescartar: (gatilho: HTMLButtonElement) => void;
  readonly corrigirPara: string | null;
};

function BotoesDoProblema({ aoTentarDeNovo, aoDescartar, corrigirPara }: AcoesDoCartao) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={aoTentarDeNovo}
        className={cn(
          'flex h-12 grow items-center justify-center border-2 border-foreground text-base font-semibold active:bg-secondary',
          FOCO,
        )}
      >
        Tentar de novo
      </button>
      {corrigirPara === null ? null : (
        <Link
          to={corrigirPara}
          className={cn(
            'flex h-12 grow items-center justify-center gap-2 bg-primary text-base font-semibold text-primary-foreground active:bg-success',
            FOCO,
          )}
        >
          <Pencil aria-hidden="true" size={18} />
          Corrigir
        </Link>
      )}
      <button
        type="button"
        aria-label="Descartar lançamento"
        onClick={(evento) => { aoDescartar(evento.currentTarget); }}
        className={cn(
          'flex size-12 shrink-0 items-center justify-center border-2 border-destructive text-destructive active:bg-status-danger-soft',
          FOCO,
        )}
      >
        <Trash2 aria-hidden="true" size={22} />
      </button>
    </div>
  );
}

function moldura(situacao: ItemDaFila['situacao']): string {
  if (situacao === 'recusado' || situacao === 'rejeitado') return 'border-2 border-destructive bg-card';
  if (situacao === 'em_revisao') return 'border-l-4 border-status-conflict bg-card';
  return 'border border-border bg-card';
}

function textoDaRejeicao(motivo: string | null): string {
  return motivo === null
    ? 'Quem aprova recusou este lançamento. Corrija e reenvie, ou descarte.'
    : `Quem aprova recusou: ${motivo}`;
}

function mensagem({ situacao, erro }: ItemDaFila, motivo: string | null): ReactNode {
  if (situacao === 'em_revisao')
    return erro?.codigo === 'vinculo_desativado' ? ERROS['vinculo_desativado'] : TEXTO_DO_CONFLITO;
  if (situacao === 'rejeitado') return textoDaRejeicao(motivo);
  if (situacao !== 'recusado') return null;
  if (erro === null) return 'O servidor não aceitou este lançamento.';
  return ERROS[erro.codigo] ?? `O servidor não aceitou (${erro.codigo}).`;
}

export function CartaoDaPendencia({ item, acoes }: { readonly item: ItemDaFila; readonly acoes: AcoesDoCartao }) {
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  const texto = mensagem(item, motivoDaRejeicao(campo.foto, item.lancamento.id));
  return (
    <li className={cn('flex flex-col gap-3 p-4', moldura(item.situacao))}>
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-[17px] leading-5.5 font-semibold">{titulo}</span>
          <span className="text-base leading-5 tabular-nums">{detalhe}</span>
        </span>
        <SeloDaFila situacao={item.situacao} />
      </div>
      {texto === null ? null : <p className="text-base leading-5.5">{texto}</p>}
      {item.situacao === 'recusado' ? <BotoesDoProblema {...acoes} /> : null}
      {item.situacao === 'rejeitado' && acoes.corrigirPara !== null ? (
        <Link
          to={acoes.corrigirPara}
          className={cn(
            'flex h-12 items-center justify-center bg-primary text-base font-semibold text-primary-foreground active:bg-success',
            FOCO,
          )}
        >
          Corrigir e reenviar
        </Link>
      ) : null}
      {item.situacao === 'rejeitado' ? (
        <button
          type="button"
          onClick={(evento) => { acoes.aoDescartar(evento.currentTarget); }}
          className={cn(
            'flex h-12 items-center justify-center border-2 border-destructive text-base font-semibold text-destructive',
            FOCO,
          )}
        >
          Descartar
        </button>
      ) : null}
    </li>
  );
}
