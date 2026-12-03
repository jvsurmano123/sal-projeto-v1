import { Botao } from '@central/ui';
import type { ReactNode } from 'react';

const CODIGOS_SEM_PERMISSAO = ['acao_fora_do_papel_na_equipe', 'sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil'];

export function ehSemPermissao(erro: { readonly codigo: string }) {
  return CODIGOS_SEM_PERMISSAO.includes(erro.codigo);
}

export function ehSemSinal(erro: { readonly codigo: string }) {
  return erro.codigo === 'sem_conexao';
}

const BLOCO = 'animate-pulse bg-secondary [animation-duration:1.5s] motion-reduce:animate-none';

export function EsperaDaTela({ rotulo }: { readonly rotulo: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">{rotulo}</span>
      <span aria-hidden="true" className={`h-14 w-full ${BLOCO}`} />
      <span aria-hidden="true" className="flex gap-6">
        <span className={`h-48 grow ${BLOCO}`} />
        <span className={`h-48 grow ${BLOCO}`} />
      </span>
      <span aria-hidden="true" className={`h-64 w-full ${BLOCO}`} />
    </div>
  );
}

export function AvisoSemSinal({ children }: { readonly children: ReactNode }) {
  return (
    <div role="status" className="flex flex-col gap-0.5 border-l-3 border-status-offline bg-status-offline-soft p-3">
      <p className="text-sm leading-5 font-semibold text-status-offline">Sem sinal · só leitura</p>
      <p className="text-[13px] leading-[18px] text-foreground">{children}</p>
    </div>
  );
}

export function FalhaDaTela(props: {
  readonly erro: { readonly codigo: string };
  readonly oQue: string;
  readonly aoTentarDeNovo: () => void;
}) {
  const semSinal = ehSemSinal(props.erro);
  return (
    <div className="flex max-w-[560px] flex-col items-start gap-4">
      <div
        role="alert"
        className={`flex flex-col gap-0.5 self-stretch border-l-3 p-3 ${semSinal ? 'border-status-offline bg-status-offline-soft' : 'border-destructive bg-status-danger-soft'}`}
      >
        <p className={`text-sm leading-5 font-semibold ${semSinal ? 'text-status-offline' : 'text-destructive'}`}>
          {semSinal ? 'Sem sinal' : 'O servidor não respondeu'}
        </p>
        <p className="text-[13px] leading-[18px] text-foreground">
          {semSinal
            ? `${props.oQue} precisa de internet. Confira a conexão e tente de novo.`
            : `Não deu para abrir ${props.oQue.toLowerCase()} agora. Tente de novo em alguns minutos.`}
        </p>
      </div>
      <Botao variante="secundario" onClick={props.aoTentarDeNovo}>
        Tentar de novo
      </Botao>
    </div>
  );
}

export function SemVersaoPublicada(props: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <section className="flex max-w-[560px] flex-col items-start gap-3">
      <h2 className="font-display text-titulo-2 font-semibold text-foreground">{props.titulo}</h2>
      <p className="text-sm leading-5 text-muted-foreground">{props.children}</p>
    </section>
  );
}
