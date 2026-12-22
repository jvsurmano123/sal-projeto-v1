import type { ItemDaFila } from '@central/aplicacao';
import { dependeDeAlgum, motivoDaRejeicao } from '@central/dominio';
import { cn } from '@central/ui';
import { Pencil, Trash2 } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { Link } from 'react-router';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { AvisoDoCocho } from '../modulos/distribuicao/apoio/AvisoDoCocho.tsx';
import { descricaoDoLancamento } from './descricaoDoLancamento.ts';
import { pedeAcao } from './estadoDaFaixa.ts';
import { CODIGO_DE_OUTRA_CONTA, motivoDaRecusa, motivoDoQueDaParaCorrigir, textoDaRevisao } from './motivosDaRecusa.ts';
import { SeloDaFila } from './SeloDaFila.tsx';

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

const TEXTO_DA_ESPERA =
  'Está esperando a correção do lançamento anterior, que foi recusado. Quando ele for corrigido, este sobe sozinho.';

const TEXTO_DO_REGISTRO =
  'O servidor ainda não reconheceu este aparelho na sua conta. Com internet, tentamos de novo sozinhos.';

export type AcoesDoCartao = {
  readonly aoTentarDeNovo: () => void;
  readonly aoDescartar: (evento: MouseEvent<HTMLButtonElement>) => void;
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
        onClick={aoDescartar}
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

function esperaOAnterior({ situacao, lancamento }: ItemDaFila, fila: ReadonlyArray<ItemDaFila>): boolean {
  const recusados = new Set(fila.filter(pedeAcao).map((item) => item.lancamento.id));
  return situacao === 'aguardando_envio' && dependeDeAlgum(lancamento, recusados);
}

function mensagem({ situacao, erro }: ItemDaFila, motivo: string | null, corrigirPara: string | null): ReactNode {
  if (situacao === 'em_revisao') return textoDaRevisao(erro?.codigo);
  if (situacao === 'rejeitado') return textoDaRejeicao(motivo);
  if (situacao === 'recusado')
    return (corrigirPara === null ? motivoDaRecusa : motivoDoQueDaParaCorrigir)(erro ?? { codigo: '' });
  return erro?.codigo === CODIGO_DE_OUTRA_CONTA ? TEXTO_DO_REGISTRO : null;
}

export function CartaoDaPendencia({ item, acoes }: { readonly item: ItemDaFila; readonly acoes: AcoesDoCartao }) {
  const { campo } = useFazendaNoCampo();
  const { titulo, detalhe } = descricaoDoLancamento(campo.foto, item.lancamento);
  const texto = esperaOAnterior(item, campo.fila)
    ? TEXTO_DA_ESPERA
    : mensagem(item, motivoDaRejeicao(campo.foto, item.lancamento.id), acoes.corrigirPara);
  const foraDosNumeros =
    item.situacao === 'aguardando_envio' && campo.naoRefletidos.some(({ id }) => id === item.lancamento.id);
  return (
    <li className={cn('flex flex-col gap-3 p-4', moldura(item.situacao))}>
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-[17px] leading-5.5 font-semibold">{titulo}</span>
          <span className="text-base leading-5 tabular-nums">{detalhe}</span>
        </span>
        <SeloDaFila situacao={item.situacao} />
      </div>
      {foraDosNumeros ? (
        <AvisoDoCocho>Guardado, mas ainda não entrou nos números. Não lance de novo.</AvisoDoCocho>
      ) : null}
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
          onClick={acoes.aoDescartar}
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
