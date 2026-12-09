import type { DadosDoFechamentoDaTelaDeNutricao } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { BarraDoFechamento } from '../componentes/BarraDoFechamento.tsx';
import { DialogosDoDocumento, type EtapaDoDocumento } from '../componentes/documento/DialogosDoDocumento.tsx';
import { GraficoRealAlvo } from '../componentes/GraficoRealAlvo.tsx';
import { IndicadoresDoFechamento } from '../componentes/IndicadoresDoFechamento.tsx';
import { ListaDoFechamento } from '../componentes/ListaDoFechamento.tsx';
import { SugestaoDeAjuste } from '../componentes/SugestaoDeAjuste.tsx';
import { TabelaDoFechamento } from '../componentes/TabelaDoFechamento.tsx';
import { useIndisponivel } from '../../comum';

export const prancheta = 'T-221' as const;

function Fechamento(props: { readonly conteudo: DadosDoFechamentoDaTelaDeNutricao; readonly fazendaId: string }) {
  const { conteudo, fazendaId } = props;
  const [abertas, setAbertas] = useState<readonly string[]>(['garrote']);
  const [etapa, setEtapa] = useState<EtapaDoDocumento>('nenhuma');
  const { aviso, tentar: simular } = useIndisponivel(
    'Recalcular, decidir a sugestão e emitir o fechamento ainda não gravam no banco. Nada é simulado.',
  );
  const alternar = (id: string) => {
    setAbertas((atuais) => (atuais.includes(id) ? atuais.filter((item) => item !== id) : [...atuais, id]));
  };
  const categoriaDaSugestao = conteudo.categorias.find((categoria) => categoria.id === conteudo.sugestao?.categoriaId);
  return (
    <>
      <BarraDoFechamento
        conteudo={conteudo}
        aoRecalcular={simular}
        aoAbrirHistorico={() => {
          setEtapa('historico');
        }}
        aoEntregar={() => {
          setEtapa('publicar');
        }}
      />
      {conteudo.avisoDoPan === null || conteudo.avisoDoPan === undefined ? null : (
        <p
          role="status"
          className="border-l-3 border-status-warning bg-status-warning-soft px-4 py-3 text-sm leading-5"
        >
          {conteudo.avisoDoPan}
        </p>
      )}
      <IndicadoresDoFechamento conteudo={conteudo} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="flex flex-col">
          <TabelaDoFechamento conteudo={conteudo} fazendaId={fazendaId} abertas={abertas} alternar={alternar} />
          <ListaDoFechamento conteudo={conteudo} fazendaId={fazendaId} abertas={abertas} alternar={alternar} />
        </div>
        <div className="flex flex-col gap-5">
          <GraficoRealAlvo conteudo={conteudo} />
          {conteudo.sugestao !== null && categoriaDaSugestao !== undefined ? (
            <SugestaoDeAjuste sugestao={conteudo.sugestao} categoria={categoriaDaSugestao} aoDecidir={simular} />
          ) : null}
        </div>
      </div>
      <label className="flex flex-col gap-2 text-sm leading-5 font-semibold text-foreground">
        Comentário da consultora (vai no PDF)
        <textarea
          rows={4}
          placeholder="Escreva o que o cliente precisa saber sobre este mês…"
          className="border border-input bg-card px-3 py-2 text-sm leading-5 font-normal text-foreground"
        />
      </label>
      {aviso}
      <DialogosDoDocumento etapa={etapa} documento={conteudo.documento} aoIrPara={setEtapa} aoSimular={simular} />
    </>
  );
}

export function TelaFechamento() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.nutricao.fechamento);
  return (
    <PaginaDaAba titulo="Fechamento de consumo" leitura={leitura}>
      {(conteudo) => <Fechamento conteudo={conteudo} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
