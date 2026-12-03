import type { ItemDaFila } from '@central/aplicacao';
import type { PacoteDoCampo, PayloadsDoCampo } from '@central/dominio';
import { cn } from '@central/ui';
import { CircleCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { CampoDeSelecao } from '../componentes/CampoDeSelecao.tsx';
import { ERROS } from '../componentes/CartaoDaPendencia.tsx';
import { descricaoDoLancamento } from '../componentes/descricaoDoLancamento.ts';
import { EstadoDoCampo } from '../componentes/EstadoDoCampo.tsx';
import { NumeroDoCampo } from '../componentes/NumeroDoCampo.tsx';
import { useFazendaNoCampo } from '../dados/fazendaNoCampo.tsx';
import { useCasosDoCampo } from '../dados/ProvedorDoCampo.tsx';

export const prancheta = 'T-592' as const;

const FOCO = 'focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-foreground';

type Distribuicao = PayloadsDoCampo['distribuicao'];

function Cabecalho({ subtitulo, fecharPara }: { readonly subtitulo: string; readonly fecharPara: string }) {
  return (
    <header className="flex h-15 shrink-0 items-center gap-2 border-b-2 border-foreground bg-card pr-2 pl-4">
      <div className="flex min-w-0 grow flex-col">
        <h1 className="font-body text-lg leading-5.5 font-semibold">Corrigir lançamento</h1>
        <p className="truncate text-sm leading-4.5">{subtitulo}</p>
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

function useCorrecao(item: ItemDaFila, payload: Distribuicao) {
  const { perfil, fazendaId, online, sincronizar } = useFazendaNoCampo();
  const { corrigirNoCampo } = useCasosDoCampo();
  const navegar = useNavigate();
  const [cochoId, setCochoId] = useState(payload.cochoId);
  const [sacos, setSacos] = useState(String(payload.sacos));
  const [recusa, setRecusa] = useState<string | null>(null);
  const salvar = async () => {
    const resultado = await corrigirNoCampo({
      usuario: perfil.usuario,
      fazendaId,
      id: item.lancamento.id,
      fato: { tipo: 'distribuicao', payload: { ...payload, cochoId, sacos: Number(sacos.replace(',', '.')) } },
    });
    if (!resultado.ok) {
      setRecusa(ERROS[resultado.erro.codigo] ?? `Não deu para salvar (${resultado.erro.codigo}).`);
      return;
    }
    if (online) void sincronizar();
    void navegar(`/campo/${fazendaId}/pendencias`);
  };
  return { cochoId, setCochoId, sacos, setSacos, recusa, salvar };
}

function FormularioDaDistribuicao({ item, payload }: { readonly item: ItemDaFila; readonly payload: Distribuicao }) {
  const { campo, nomeDaFazenda } = useFazendaNoCampo();
  const correcao = useCorrecao(item, payload);
  const erroNoCocho = erroDoCocho(campo.foto, payload, correcao.cochoId);
  const lote = campo.foto.lotes.find(({ id }) => id === payload.loteId)?.nome ?? 'lote';
  const motivo = item.erro === null ? 'o servidor não aceitou.' : (ERROS[item.erro.codigo] ?? item.erro.codigo);
  return (
    <main id="conteudo" className="flex grow flex-col gap-4 p-4">
      <p className="border-l-3 border-status-danger bg-status-danger-soft p-3 text-base leading-5.5">
        <strong>Motivo:</strong> {motivo}
      </p>
      <CampoDeSelecao
        rotulo="Cocho"
        valor={correcao.cochoId}
        aoMudar={correcao.setCochoId}
        opcoes={opcoesDeCocho(campo.foto, payload.loteId)}
        {...(erroNoCocho === undefined ? {} : { erro: erroNoCocho })}
      />
      <NumeroDoCampo
        rotulo="Sacos no cocho"
        unidade="sacos"
        inputMode="numeric"
        valor={correcao.sacos}
        aoMudar={correcao.setSacos}
      />
      <div className="flex flex-col gap-1 border border-dashed border-input p-3 text-base leading-5.5">
        <p className="font-semibold">Identificadores (só leitura)</p>
        <p>{`Lote: ${lote} · Fazenda: ${nomeDaFazenda} · Este aparelho`}</p>
      </div>
      {correcao.recusa === null ? null : (
        <p role="alert" className="text-base leading-5.5 font-medium text-destructive">
          {correcao.recusa}
        </p>
      )}
      <button
        type="button"
        onClick={() => void correcao.salvar()}
        className={cn(
          'flex h-18 items-center justify-center gap-2.5 bg-primary text-xl font-semibold text-primary-foreground active:bg-success',
          FOCO,
        )}
      >
        <CircleCheck aria-hidden="true" size={24} />
        Salvar correção
      </button>
      <p className="text-base leading-5.5">A correção volta para a fila de envio.</p>
    </main>
  );
}

export function TelaCorrigirLancamento() {
  const { id = '' } = useParams();
  const { campo, perfil, fazendaId } = useFazendaNoCampo();
  const navegar = useNavigate();
  const voltar = `/campo/${fazendaId}/pendencias`;
  const item = campo.fila.find(({ lancamento }) => lancamento.id === id && lancamento.tipo === 'distribuicao');
  const recusado = item?.situacao === 'recusado' && item.autorId === perfil.usuarioId;
  const lancamento = item?.lancamento;
  const subtitulo = lancamento === undefined ? '' : descricaoDoLancamento(campo.foto, lancamento).titulo;
  return (
    <div className="flex min-h-dvh flex-col bg-background font-body text-foreground" data-density="field">
      <Cabecalho subtitulo={subtitulo} fecharPara={voltar} />
      {recusado && lancamento?.tipo === 'distribuicao' ? (
        <FormularioDaDistribuicao item={item} payload={lancamento.payload} />
      ) : (
        <main id="conteudo" className="flex grow flex-col p-4">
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
        </main>
      )}
    </div>
  );
}
