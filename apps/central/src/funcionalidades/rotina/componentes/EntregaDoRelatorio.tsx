import type { Visita } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useCallback, useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { AvisoDeFalha, TextoLongo, useLeitura } from '../../comum';
import { diaEMes, type FalhaDoRelatorio, type RelatorioEntregue } from '../../entrega/index.ts';

type Envio =
  { readonly tipo: 'parado' } | { readonly tipo: 'gerando' } | { readonly tipo: 'falhou'; readonly texto: string };

const TEXTO_DA_FALHA: Readonly<Record<FalhaDoRelatorio['codigo'], string>> = {
  visita_sem_checkout:
    'A visita ainda não tem check-out sincronizado. O relatório só é entregue depois do check-out (D-317).',
  visita_inexistente: 'A visita não foi encontrada no servidor. Atualize a tela.',
  sem_permissao: 'O seu papel não entrega relatório nesta fazenda.',
  sem_conexao: 'Sem sinal: o relatório não foi entregue. Tente de novo quando conectar.',
  falha_no_servidor: 'O servidor não respondeu: o relatório não foi entregue. Tente de novo.',
  indisponivel: 'A entrega do relatório não está ligada neste ambiente: nada foi entregue.',
};

function Entregue({ entrega }: { readonly entrega: RelatorioEntregue }) {
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-sm leading-5 text-foreground">
      <SeloDeStatus estado="ok" palavra={`Entregue ${diaEMes(entrega.entregueEm)} · v${String(entrega.versao)}`} />
      <span>O cliente recebe o PDF em Entregas.</span>
    </p>
  );
}

function FormularioDaEntrega(props: {
  readonly visita: Visita;
  readonly salvo: 'sim' | 'nao';
  readonly rotulo: string;
  readonly aoEntregar: (entrega: RelatorioEntregue) => void;
}) {
  const { relatorioDaVisita, novaChaveDeEntrega } = useCasosDeUso();
  const [comentario, setComentario] = useState('');
  const [chave, setChave] = useState(() => novaChaveDeEntrega());
  const [envio, setEnvio] = useState<Envio>({ tipo: 'parado' });
  const semTexto = props.visita.relatorio.trim().length === 0;
  const entregar = () => {
    setEnvio({ tipo: 'gerando' });
    const texto = comentario.trim();
    void relatorioDaVisita
      .entregar({
        fazendaId: props.visita.fazendaId,
        visitaId: props.visita.id,
        comentario: texto.length === 0 ? null : texto,
        entregaId: chave,
      })
      .then((resultado) => {
        if (!resultado.ok) {
          setEnvio({ tipo: 'falhou', texto: TEXTO_DA_FALHA[resultado.erro.codigo] });
          return;
        }
        setEnvio({ tipo: 'parado' });
        setChave(novaChaveDeEntrega());
        props.aoEntregar(resultado.valor);
      });
  };
  const falta = semTexto ? 'Escreva e salve o relatório para entregar' : 'Salve o relatório para entregar';
  return (
    <div className="flex flex-col gap-3">
      <TextoLongo rotulo="Comentário para o cliente (opcional)" valor={comentario} linhas={3} aoMudar={setComentario} />
      {envio.tipo === 'falhou' ? (
        <p role="alert" className="border-l-3 border-destructive bg-status-danger-soft p-3 text-sm text-foreground">
          {envio.texto}
        </p>
      ) : null}
      <Botao
        className="self-start"
        disabled={semTexto || props.salvo === 'nao'}
        carregando={envio.tipo === 'gerando'}
        textoCarregando="Gerando o PDF…"
        onClick={entregar}
      >
        {semTexto || props.salvo === 'nao' ? falta : props.rotulo}
      </Botao>
    </div>
  );
}

export function EntregaDoRelatorio(props: { readonly visita: Visita; readonly salvo: 'sim' | 'nao' }) {
  const { relatorioDaVisita } = useCasosDeUso();
  const { ler } = relatorioDaVisita;
  const visitaId = props.visita.id;
  const lerEntrega = useCallback(() => ler(visitaId), [ler, visitaId]);
  const { situacao, atualizar } = useLeitura(lerEntrega);
  const [nova, setNova] = useState<RelatorioEntregue | null>(null);
  if (situacao.tipo === 'carregando') {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Conferindo se o relatório já foi entregue…
      </p>
    );
  }
  if (situacao.tipo === 'falhou') return <AvisoDeFalha erro={situacao.erro} aoTentar={atualizar} />;
  const entregue = nova ?? situacao.valor;
  return (
    <section aria-label="Entrega ao cliente" className="flex flex-col gap-3 border-t border-border pt-4">
      <h2 className="font-body text-titulo-3 font-semibold">Entrega ao cliente</h2>
      {entregue === null ? null : <Entregue entrega={entregue} />}
      <FormularioDaEntrega
        visita={props.visita}
        salvo={props.salvo}
        rotulo={entregue === null ? 'Entregar relatório' : 'Entregar de novo'}
        aoEntregar={setNova}
      />
    </section>
  );
}
