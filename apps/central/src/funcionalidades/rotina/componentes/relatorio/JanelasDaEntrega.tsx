import type { RelatorioMontado } from '@central/dominio';
import { Botao } from '@central/ui';
import { Gaveta } from '../../../comum';
import type { EntregaDaVisitaNaTela } from '../../dados/useEntregaDaVisita.ts';
import { contar, daFazenda } from '../../textos.ts';
import { avisoDasFotosNoCelular } from './textosDaEntrega.ts';

function conteudoDoPdf({ fotosQueVao, combinamos }: RelatorioMontado): string {
  const [fotos, acoes] = [contar(fotosQueVao, 'foto', 'fotos'), contar(combinamos.length, 'ação', 'ações')];
  if (fotosQueVao === 0 && combinamos.length === 0) return 'sem fotos e sem ações';
  if (fotosQueVao === 0) return `sem fotos e com ${acoes}`;
  return combinamos.length === 0 ? `com ${fotos} e sem ações` : `com ${fotos} e ${acoes}`;
}

function Confirmacao(props: {
  readonly montado: RelatorioMontado;
  readonly fazenda: string;
  readonly rotulo: string;
  readonly entrega: EntregaDaVisitaNaTela;
}) {
  const { montado, entrega } = props;
  const entregando = entrega.passo.tipo === 'entregando';
  const fechar = () => {
    if (!entregando) entrega.fechar();
  };
  return (
    <Gaveta
      forma="modal"
      titulo={`Entregar o relatório ${daFazenda(props.fazenda)}?`}
      aoFechar={fechar}
      rodape={
        <>
          <Botao variante="secundario" className="h-11" disabled={entregando} onClick={fechar}>
            Voltar
          </Botao>
          <Botao
            className="h-11"
            carregando={entregando}
            textoCarregando="Entregando…"
            disabled={montado.resumo.situacao === 'vazio'}
            onClick={() => void entrega.entregar(montado)}
          >
            {props.rotulo}
          </Botao>
        </>
      }
    >
      <p className="text-sm">
        {`O cliente passa a ver o PDF ${conteudoDoPdf(montado)}. Depois de entregue, esta versão não muda.`}
      </p>
      {montado.resumo.situacao === 'so_as_observacoes' ? (
        <p role="alert" className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm">
          O resumo ainda é o texto das suas observações. Confira antes de entregar.
        </p>
      ) : null}
      {montado.fotosNoCelular === 0 ? null : (
        <p className="border-l-3 border-status-warning bg-status-warning-soft p-3 text-sm">
          {avisoDasFotosNoCelular(montado.fotosNoCelular)}
        </p>
      )}
    </Gaveta>
  );
}

function Previa(props: {
  readonly endereco: string;
  readonly versaoEntregue: number | undefined;
  readonly aoFechar: () => void;
}) {
  const { endereco, versaoEntregue, aoFechar } = props;
  const situacao =
    versaoEntregue === undefined
      ? 'Nada foi entregue ainda.'
      : `O cliente ainda vê a versão ${String(versaoEntregue)}.`;
  return (
    <Gaveta titulo="Como o cliente recebe" aoFechar={aoFechar} forma="modal">
      <p className="text-sm text-muted-foreground">{`Prévia. ${situacao}`}</p>
      <iframe title="Prévia do relatório" src={endereco} className="h-[60dvh] w-full border border-border bg-card" />
      <a
        href={endereco}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center self-start text-sm font-medium text-primary hover:underline"
      >
        Abrir em outra aba
      </a>
    </Gaveta>
  );
}

export function JanelasDaEntrega(props: {
  readonly fazenda: string;
  readonly rotulo: string;
  readonly versaoEntregue: number | undefined;
  readonly entrega: EntregaDaVisitaNaTela;
}) {
  const { passo, fechar } = props.entrega;
  if (passo.tipo === 'previa')
    return <Previa endereco={passo.endereco} versaoEntregue={props.versaoEntregue} aoFechar={fechar} />;
  if (passo.tipo === 'confirmar' || passo.tipo === 'entregando')
    return <Confirmacao {...props} montado={passo.montado} />;
  return null;
}
