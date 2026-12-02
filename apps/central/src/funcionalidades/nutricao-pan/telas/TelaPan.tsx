import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import type { AcaoEmAndamento } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { FalhaDaLeitura } from '../../carteira/index.ts';
import { EsperaDoPan, PanSemPermissao } from '../componentes/EstadosDoPan.tsx';
import { PreviaDoUsoAtual } from '../componentes/PreviaDoUsoAtual.tsx';
import { PrimeiroPan } from '../componentes/PrimeiroPan.tsx';
import { usePanDaFazenda, type AcoesDoPan, type LeituraDoPan, type ResultadoDaAcao } from '../dados/usePanDaFazenda.ts';
import { mensagemDaFalha } from '../textos.ts';
import { EditorDoPan } from './EditorDoPan.tsx';

export const prancheta = 'T-220' as const;

const ANO = /^\d{4}$/;

function anoDaBusca(texto: string | null): number | undefined {
  return texto !== null && ANO.test(texto) ? Number(texto) : undefined;
}

function useMesesDasAguas(ano: number): ReadonlySet<number> {
  const { calendarioDoPan } = useCasosDeUso();
  const calendario = calendarioDoPan(ano);
  return new Set(calendario.ok ? calendario.valor.epocas.aguas.meses : []);
}

function ComecoDoPan({
  ano,
  acoes,
  leitura,
}: {
  readonly ano: number;
  readonly acoes: AcoesDoPan;
  readonly leitura: Extract<LeituraDoPan, { readonly tipo: 'sem_pan' }>;
}) {
  const rebanho = leitura.rebanhoDeHoje;
  const nomes = new Map(leitura.suplementos.map(({ id, nome }) => [id, nome]));
  const [emAndamento, setEmAndamento] = useState<AcaoEmAndamento>('nenhuma');
  const [erro, setErro] = useState<string | undefined>(undefined);
  const comecar = async (acao: () => Promise<ResultadoDaAcao>) => {
    setEmAndamento('salvando');
    const resultado = await acao();
    setEmAndamento('nenhuma');
    setErro(resultado.ok ? undefined : mensagemDaFalha(resultado.erro.codigo));
  };
  return (
    <div className="flex flex-wrap items-start gap-6 px-4 pt-6 pb-12 md:px-12">
      <PrimeiroPan
        ano={ano}
        cabecasHoje={rebanho.reduce((soma, { cabecas }) => soma + cabecas, 0)}
        categorias={rebanho.length}
        emAndamento={emAndamento}
        erro={erro}
        aoPreencherComUsoAtual={() => void comecar(acoes.preencherComUsoAtual)}
        aoComecarEmBranco={() => void comecar(acoes.comecarEmBranco)}
      />
      {leitura.previa.length === 0 ? null : (
        <PreviaDoUsoAtual linhas={leitura.previa} nomeDoSuplemento={(id) => nomes.get(id) ?? id} />
      )}
    </div>
  );
}

function ConteudoDoPan({ fazendaId, ano }: { readonly fazendaId: string; readonly ano: number }) {
  const acoes = usePanDaFazenda(fazendaId, ano);
  const mesesDasAguas = useMesesDasAguas(ano);
  const { leitura } = acoes;
  switch (leitura.tipo) {
    case 'carregando':
      return (
        <div className="px-4 pt-6 md:px-12">
          <EsperaDoPan />
        </div>
      );
    case 'sem_permissao':
      return (
        <div className="px-4 pt-6 md:px-12">
          <PanSemPermissao />
        </div>
      );
    case 'falhou':
      return (
        <div className="px-4 pt-6 md:px-12">
          <FalhaDaLeitura erro={{ codigo: leitura.codigo }} oQue="O PAN" aoTentarDeNovo={acoes.tentarDeNovo} />
        </div>
      );
    case 'sem_pan':
      return <ComecoDoPan ano={ano} acoes={acoes} leitura={leitura} />;
    case 'pronto':
      return <EditorDoPan ano={ano} pan={leitura.pan} acoes={acoes} mesesDasAguas={mesesDasAguas} />;
  }
}

export function TelaPan() {
  const { fazendaId = '' } = useParams();
  const [busca] = useSearchParams();
  const { anoDoProximoPan } = useCasosDeUso();
  const ano = anoDaBusca(busca.get('ano')) ?? anoDoProximoPan();
  return (
    <section aria-labelledby="titulo-do-pan" className="flex flex-col gap-4 pt-8">
      <h2 id="titulo-do-pan" className="px-4 font-display md:px-12 text-titulo-1 font-semibold text-foreground">
        {`PAN · Programa Anual de Nutrição ${String(ano)}`}
      </h2>
      <ConteudoDoPan key={`${fazendaId}:${String(ano)}`} fazendaId={fazendaId} ano={ano} />
    </section>
  );
}
