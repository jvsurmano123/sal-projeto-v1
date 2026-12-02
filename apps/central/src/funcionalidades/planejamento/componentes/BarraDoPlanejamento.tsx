import { Botao } from '@central/ui';
import { useId } from 'react';

export type AcaoDaBarra = 'nenhuma' | 'salvando' | 'publicando';

export type EstadoDaBarra =
  | {
      readonly tipo: 'rascunho';
      readonly baseadoNa: { readonly numero: number; readonly vigenteDesde: string } | null;
      readonly proximaVersao: number;
      readonly alteracoes: number;
      readonly motivoParaNaoPublicar: string | undefined;
      readonly acao: AcaoDaBarra;
    }
  | {
      readonly tipo: 'publicada';
      readonly versao: number;
      readonly vigenteDesde: string;
      readonly podeEditar: boolean;
    }
  | { readonly tipo: 'sem_versao' };

export type PropsDaBarraDoPlanejamento = {
  readonly documento: string;
  readonly estado: EstadoDaBarra;
  readonly aoSalvar: () => void;
  readonly aoPublicar: () => void;
  readonly aoEditar: () => void;
};

function Selo({ texto, estilo }: { readonly texto: string; readonly estilo: 'rascunho' | 'publicada' }) {
  return (
    <span
      className={`shrink-0 rounded-[3px] border px-2 py-[3px] text-xs leading-4 font-semibold whitespace-pre ${estilo === 'rascunho' ? 'border-input bg-card text-foreground' : 'border-transparent bg-status-ok-soft text-status-ok'}`}
    >
      {texto}
    </span>
  );
}

function Detalhe({ texto }: { readonly texto: string }) {
  return <span className="text-[13px] leading-4 text-muted-foreground">{texto}</span>;
}

function textoDasAlteracoes(alteracoes: number): string {
  if (alteracoes === 0) return 'sem alterações';
  return alteracoes === 1 ? '1 alteração' : `${String(alteracoes)} alterações`;
}

function AcoesDoRascunho({
  estado,
  aoSalvar,
  aoPublicar,
}: Pick<PropsDaBarraDoPlanejamento, 'aoSalvar' | 'aoPublicar'> & {
  readonly estado: Extract<EstadoDaBarra, { tipo: 'rascunho' }>;
}) {
  const idDoMotivo = useId();
  const { motivoParaNaoPublicar: motivo, acao } = estado;
  return (
    <>
      {motivo === undefined ? null : (
        <span id={idDoMotivo} className="text-[13px] leading-4 text-foreground">
          {motivo}
        </span>
      )}
      <Botao
        variante="secundario"
        carregando={acao === 'salvando'}
        textoCarregando="Salvando…"
        disabled={acao === 'publicando'}
        onClick={aoSalvar}
        className="h-9 px-3.5"
      >
        Salvar rascunho
      </Botao>
      <Botao
        variante="primario"
        carregando={acao === 'publicando'}
        textoCarregando="Publicando…"
        disabled={acao === 'salvando' || motivo !== undefined}
        aria-describedby={motivo === undefined ? undefined : idDoMotivo}
        onClick={aoPublicar}
        className="h-9 px-3.5"
      >
        {`Publicar v${String(estado.proximaVersao)}`}
      </Botao>
    </>
  );
}

function SeloDoEstado({ estado }: { readonly estado: EstadoDaBarra }) {
  switch (estado.tipo) {
    case 'rascunho':
      return <Selo texto="Rascunho" estilo="rascunho" />;
    case 'publicada':
      return <Selo texto={`Publicado v${String(estado.versao)}`} estilo="publicada" />;
    case 'sem_versao':
      return null;
  }
}

function DetalheDoEstado({ estado }: { readonly estado: EstadoDaBarra }) {
  switch (estado.tipo) {
    case 'rascunho': {
      const base =
        estado.baseadoNa === null
          ? 'primeira versão da fazenda'
          : `baseado na v${String(estado.baseadoNa.numero)} (vigente desde ${estado.baseadoNa.vigenteDesde})`;
      return <Detalhe texto={`${base} · ${textoDasAlteracoes(estado.alteracoes)}`} />;
    }
    case 'publicada':
      return <Detalhe texto={`vigente desde ${estado.vigenteDesde} · só leitura`} />;
    case 'sem_versao':
      return <Detalhe texto="nenhuma versão publicada ainda" />;
  }
}

export function BarraDoPlanejamento({ documento, estado, aoSalvar, aoPublicar, aoEditar }: PropsDaBarraDoPlanejamento) {
  return (
    <div
      role="region"
      aria-label={`Documento ${documento}`}
      aria-busy={estado.tipo === 'rascunho' && estado.acao !== 'nenhuma'}
      className="flex flex-wrap items-center gap-4 border border-border bg-secondary px-4 py-3"
    >
      <SeloDoEstado estado={estado} />
      <span className="text-sm leading-[18px] font-semibold whitespace-pre text-foreground">{documento}</span>
      <DetalheDoEstado estado={estado} />
      <span className="grow" />
      {estado.tipo === 'rascunho' ? (
        <AcoesDoRascunho estado={estado} aoSalvar={aoSalvar} aoPublicar={aoPublicar} />
      ) : null}
      {estado.tipo === 'publicada' && estado.podeEditar ? (
        <Botao variante="secundario" onClick={aoEditar} className="h-9 px-3.5">
          Fazer nova versão
        </Botao>
      ) : null}
    </div>
  );
}
