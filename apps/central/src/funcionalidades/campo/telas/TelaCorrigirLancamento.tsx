import type { ItemDaFila } from '@central/aplicacao';
import { motivoDaRejeicao, type PacoteDoCampo, type PayloadsDoCampo } from '@central/dominio';
import { cn } from '@central/ui';
import { CircleCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CampoDeSelecao } from '../componentes/CampoDeSelecao.tsx';
import { ConfirmarSegundaDistribuicao } from '../componentes/ConfirmarSegundaDistribuicao.tsx';
import { descricaoDoLancamento } from '../componentes/descricaoDoLancamento.ts';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { NumeroDoCampo } from '../componentes/NumeroDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { CorrecaoDaRotina } from './correcao/correcaoDaRotina.tsx';
import { CorrecaoDoEstoque } from './correcao/correcaoDoEstoque.tsx';
import { CorrecaoDoRebanho } from './correcao/correcaoDoRebanho.tsx';
import { BotaoSalvar, MotivoDaRecusa, Recusa, useSalvarCorrecao } from './correcao/correcaoComum.tsx';
import { podeCorrigir } from './correcao/tiposCorrigiveis.ts';

export const prancheta = 'T-592' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

type Distribuicao = PayloadsDoCampo['distribuicao'];

function Cabecalho({ subtitulo, fecharPara }: { readonly subtitulo: string; readonly fecharPara: string }) {
  return (
    <header className="flex min-h-15 shrink-0 items-center gap-2 border-b-2 border-foreground bg-card py-2 pr-2 pl-4">
      <div className="flex min-w-0 grow flex-col">
        <h1 className="font-body text-lg leading-5.5 font-semibold">Corrigir lançamento</h1>
        <p className="text-base break-words leading-5">{subtitulo}</p>
      </div>
      <Link
        to={fecharPara}
        aria-label="Fechar"
        className={cn('flex size-12 shrink-0 items-center justify-center', FOCO)}
      >
        <X aria-hidden="true" size={24} strokeWidth={2.5} />
      </Link>
    </header>
  );
}

function opcoesDeCocho(foto: PacoteDoCampo, loteId: string) {
  const lote = foto.lotes.find(({ id }) => id === loteId);
  const ligados = new Set(foto.cochosDosLotes.filter((item) => item.loteId === loteId).map(({ cochoId }) => cochoId));
  return foto.cochos
    .filter(({ id, pastoId }) => ligados.has(id) || pastoId === lote?.pastoId)
    .map(({ id, nome, pastoId }) => ({
      valor: id,
      rotulo: `${foto.pastos.find((pasto) => pasto.id === pastoId)?.nome ?? 'Pasto'} · ${nome}`,
    }));
}

function erroDoCocho(foto: PacoteDoCampo, payload: Distribuicao, cochoId: string): string | undefined {
  const lote = foto.lotes.find(({ id }) => id === payload.loteId);
  const cocho = foto.cochos.find(({ id }) => id === cochoId);
  if (cocho === undefined) return 'Escolha o cocho.';
  if (lote?.pastoId === null || lote?.pastoId === undefined || cocho.pastoId === lote.pastoId) return undefined;
  return 'Escolha o pasto onde o lote está hoje.';
}

function SegundaNoCocho({
  item,
  correcao: { segunda, confirmarSegunda, cancelarSegunda },
}: {
  readonly item: ItemDaFila;
  readonly correcao: ReturnType<typeof useSalvarCorrecao>;
}) {
  if (segunda === null) return null;
  return (
    <ConfirmarSegundaDistribuicao
      lancamento={{ ...item.lancamento, ...segunda }}
      rotulo="Salvar esta também"
      aoCancelar={cancelarSegunda}
      aoConfirmar={() => void confirmarSegunda(segunda)}
    />
  );
}

function FormularioDaDistribuicao({ item, payload }: { readonly item: ItemDaFila; readonly payload: Distribuicao }) {
  const { campo, nomeDaFazenda } = useFazendaNoCampo();
  const [cochoId, setCochoId] = useState(payload.cochoId);
  const [sacos, setSacos] = useState(String(payload.sacos));
  const correcao = useSalvarCorrecao(item);
  const erroNoCocho = erroDoCocho(campo.foto, payload, cochoId);
  const lote = campo.foto.lotes.find(({ id }) => id === payload.loteId)?.nome ?? 'lote';
  return (
    <div className="flex flex-col gap-4">
      <MotivoDaRecusa erro={item.erro} />
      <CampoDeSelecao
        rotulo="Cocho"
        valor={cochoId}
        aoMudar={setCochoId}
        opcoes={opcoesDeCocho(campo.foto, payload.loteId)}
        {...(erroNoCocho === undefined ? {} : { erro: erroNoCocho })}
      />
      <NumeroDoCampo rotulo="Sacos no cocho" unidade="sacos" inputMode="numeric" valor={sacos} aoMudar={setSacos} />
      <div className="flex flex-col gap-1 border border-dashed border-input p-3 text-base leading-5.5">
        <p className="font-semibold">Identificadores (só leitura)</p>
        <p>{`Lote: ${lote} · Fazenda: ${nomeDaFazenda} · Este aparelho`}</p>
      </div>
      <Recusa texto={correcao.recusa} />
      <BotaoSalvar
        estado={correcao.salvando ? 'salvando' : 'pronto'}
        aoSalvar={() => {
          void correcao.salvar({
            tipo: 'distribuicao',
            payload: { ...payload, cochoId, sacos: Number(sacos.replace(',', '.')) },
          });
        }}
      />
      <SegundaNoCocho item={item} correcao={correcao} />
    </div>
  );
}

function MotivoDoAprovador({ item, foto }: { readonly item: ItemDaFila; readonly foto: PacoteDoCampo }) {
  const motivo = motivoDaRejeicao(foto, item.lancamento.id) ?? 'o servidor não aceitou.';
  return (
    <p className="border-l-3 border-status-danger bg-status-danger-soft p-3 text-base leading-5.5">
      <strong>Motivo:</strong> {motivo}
    </p>
  );
}

function FormularioDoLancamento({ item }: { readonly item: ItemDaFila }) {
  const { lancamento } = item;
  if (lancamento.tipo === 'distribuicao') return <FormularioDaDistribuicao item={item} payload={lancamento.payload} />;
  if (['batida', 'estoque_entrada', 'estoque_baixa', 'estoque_ajuste'].includes(lancamento.tipo))
    return <CorrecaoDoEstoque item={item} lancamento={lancamento} />;
  if (
    [
      'nascimento',
      'morte',
      'pesagem',
      'desmama',
      'mudanca_categoria',
      'transferencia',
      'compra',
      'venda',
      'abate',
    ].includes(lancamento.tipo)
  )
    return <CorrecaoDoRebanho item={item} lancamento={lancamento} />;
  return <CorrecaoDaRotina item={item} lancamento={lancamento} />;
}

function itemParaCorrigir(item: ItemDaFila | undefined, usuarioId: string): ItemDaFila | undefined {
  if (item === undefined || item.autorId !== usuarioId) return undefined;
  if (item.situacao !== 'recusado' && item.situacao !== 'rejeitado') return undefined;
  return podeCorrigir(item.lancamento.tipo) ? item : undefined;
}

function CorrecaoDoItem({ item, foto }: { readonly item: ItemDaFila; readonly foto: PacoteDoCampo }) {
  return (
    <>
      {item.erro === null ? <MotivoDoAprovador item={item} foto={foto} /> : null}
      <FormularioDoLancamento item={item} />
      <p className="text-base leading-5.5">
        {item.situacao === 'rejeitado'
          ? 'A correção vai como uma nova versão, ligada à recusada no histórico.'
          : 'A correção volta para a fila de envio.'}
      </p>
    </>
  );
}

export function TelaCorrigirLancamento() {
  const { id = '' } = useParams();
  const { campo, perfil, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const voltar = `/campo/${fazendaId}/pendencias`;
  const achado = campo.fila.find(({ lancamento }) => lancamento.id === id);
  const item = itemParaCorrigir(achado, perfil.usuarioId);
  const subtitulo = achado === undefined ? '' : descricaoDoLancamento(campo.foto, achado.lancamento).titulo;
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <Cabecalho subtitulo={subtitulo} fecharPara={voltar} />
      <main id="conteudo" className="flex grow flex-col gap-4 p-4">
        {item !== undefined ? (
          <CorrecaoDoItem item={item} foto={campo.foto} />
        ) : (
          <EstadoDoCampo
            icone={CircleCheck}
            titulo="Nada para corrigir"
            acao={{
              rotulo: 'Ver pendências',
              aoClicar: () => {
                void navegar(voltar);
              },
            }}
          >
            Este lançamento já foi corrigido, enviado ou descartado.
          </EstadoDoCampo>
        )}
      </main>
    </div>
  );
}
