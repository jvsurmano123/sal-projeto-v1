import type { DocumentoDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { SeloDeStatus } from '@central/ui';
import { Dialogo } from '../../../cliente/index.ts';

export const prancheta = 'T-292' as const;

const MOTIVO_DA_APROVACAO = 'A aprovação pelo gestor ainda não tem função na Central.';

function Comentario(props: { readonly rotulo: string; readonly valor?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] leading-4 font-medium text-foreground">
      {props.rotulo}
      <textarea
        rows={3}
        defaultValue={props.valor ?? ''}
        className="border border-input bg-card px-3 py-2 text-sm leading-5 font-normal text-foreground"
      />
    </label>
  );
}

export function DialogoAprovacao(props: {
  readonly documento: DocumentoDoFechamentoDaTelaDeNutricao;
  readonly aoFechar: () => void;
}) {
  const { documento } = props;
  return (
    <Dialogo
      forma="modal"
      sobretitulo="T-292 · Consultor marcado para aprovação"
      titulo="Enviar para aprovação do gestor"
      aoFechar={props.aoFechar}
      rodape={
        <Botao variante="secundario" onClick={props.aoFechar}>
          Fechar
        </Botao>
      }
    >
      <p className="text-sm leading-5 text-foreground">
        Você está em período de acompanhamento: a entrega passa pelo gestor <strong>{documento.gestor}</strong> antes de
        chegar ao cliente.
      </p>
      <Comentario rotulo="Comentário para o gestor (opcional)" />
      <section aria-label="Visão do gestor" className="flex flex-col gap-3 border border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
            Visão do gestor
          </h3>
          <SeloDeStatus estado="warning" palavra="Aguardando aprovação · 1 dia" />
        </div>
        <p className="text-sm leading-5">
          {documento.nome} · v{documento.versaoNova} · enviado por {documento.consultora} em 29/11
        </p>
        <Comentario
          rotulo="Comentário do gestor"
          valor="Revisar o consumo dos garrotes: 262 g está abaixo da tolerância."
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Botao variante="secundario" disabled title={MOTIVO_DA_APROVACAO}>
            Devolver com comentário
          </Botao>
          <Botao disabled title={MOTIVO_DA_APROVACAO}>
            Aprovar e entregar
          </Botao>
        </div>
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          O gestor só vê, comenta e aprova; não edita nem publica (D-338).
        </p>
      </section>
    </Dialogo>
  );
}
