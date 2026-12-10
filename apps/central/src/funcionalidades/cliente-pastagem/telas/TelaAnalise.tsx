import type { DadosDaAnaliseDaTelaDePastagem } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Numero, PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { Indisponivel } from '../../comum';
import { baixarPlanilhaXlsx } from '../../comum/exportacao/planilha.ts';
import { abasDaPlanilhaDaAnalise, NOME_DA_PLANILHA_DA_ANALISE } from '../componentes/planilhaDaAnalise.ts';
import { percentualDeAee, somaDeArea } from '../componentes/agrupamentos.ts';
import { AreaPorRetiro, DistribuicaoDeAee, EficienciaDeArea } from '../componentes/CartoesDeArea.tsx';
import {
  DaninhasPorInfestacao,
  EspeciesDeGramineas,
  EstruturaDosPastos,
  NivelDeInfestacao,
  PerfilDeCrescimento,
  PerfilDeInvasoras,
} from '../componentes/CartoesDeAnalise.tsx';

export const prancheta = 'T-236' as const;

const TODOS = 'todos';

function Corpo({ conteudo, retiro }: { readonly conteudo: DadosDaAnaliseDaTelaDePastagem; readonly retiro: string }) {
  const pastos = conteudo.pastos.filter((pasto) => retiro === TODOS || pasto.retiro === retiro);
  if (pastos.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum pasto cadastrado nesse retiro.</p>;
  }
  const aeeMedia = Math.round(pastos.reduce((soma, pasto) => soma + percentualDeAee(pasto), 0) / pastos.length);
  return (
    <>
      {conteudo.semAvaliacao ? (
        <p className="border border-dashed border-muted-foreground bg-status-estimated-soft px-3 py-2 text-sm leading-5 text-foreground">
          Ainda não há avaliação de pasto registrada nesta fazenda. Os cartões de condição, invasoras e estrutura ficam
          sem base até a primeira avaliação.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Pastos" valor={String(pastos.length)} />
        <Numero rotulo="Área total" valor={somaDeArea(pastos).toLocaleString('pt-BR')} unidade="ha" />
        <Numero rotulo="AEE média" valor={String(aeeMedia)} unidade="%" />
        <Numero
          rotulo="Cabeças nos pastos"
          valor={pastos.reduce((soma, pasto) => soma + pasto.cabecas, 0).toLocaleString('pt-BR')}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <EficienciaDeArea pastos={pastos} faixas={conteudo.faixasDaEficiencia} percentual={conteudo.eficienciaDeArea} />
        <AreaPorRetiro pastos={pastos} />
        <DistribuicaoDeAee pastos={pastos} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <EspeciesDeGramineas pastos={pastos} />
        <PerfilDeCrescimento pastos={pastos} />
      </div>
      {conteudo.semAvaliacao ? (
        <Cartao titulo="Invasoras e estrutura">
          <p className="text-sm text-muted-foreground">
            Sem base: a escala de invasoras (0–5), o perfil de invasoras e a estrutura aparecem depois da primeira
            avaliação de pasto. Nenhum pasto é mostrado como zero por falta de dado.
          </p>
        </Cartao>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <NivelDeInfestacao pastos={pastos} />
          <PerfilDeInvasoras pastos={pastos} />
          <DaninhasPorInfestacao pastos={pastos} />
        </div>
      )}
      <EstruturaDosPastos pastos={pastos} />
    </>
  );
}

export function TelaAnalise() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.pastagem.analise);
  const [retiro, setRetiro] = useState(TODOS);
  const [exportando, setExportando] = useState<'sim' | 'nao'>('nao');
  const [falha, setFalha] = useState<'sim' | 'nao'>('nao');
  const pronta = leitura.estado.tipo === 'pronta' ? leitura.estado.conteudo : undefined;
  const retiros = [...new Set(pronta?.pastos.map((pasto) => pasto.retiro) ?? [])];
  return (
    <PaginaDaAba
      sobretitulo="Agronomia · ocupação · infraestrutura"
      titulo="Análise de pastagens"
      leitura={leitura}
      acoes={
        <>
          <Seletor
            rotulo="Retiro"
            valor={retiro}
            aoMudar={setRetiro}
            opcoes={[{ valor: TODOS, rotulo: 'Todos os retiros' }, ...retiros.map((r) => ({ valor: r, rotulo: r }))]}
          />
          <Botao
            variante="secundario"
            disabled={pronta === undefined || exportando === 'sim'}
            aria-busy={exportando === 'sim'}
            onClick={() => {
              if (pronta === undefined) return;
              setFalha('nao');
              setExportando('sim');
              const doRetiro = {
                ...pronta,
                pastos: pronta.pastos.filter((pasto) => retiro === TODOS || pasto.retiro === retiro),
              };
              void baixarPlanilhaXlsx(NOME_DA_PLANILHA_DA_ANALISE, abasDaPlanilhaDaAnalise(doRetiro))
                .catch(() => {
                  setFalha('sim');
                })
                .finally(() => {
                  setExportando('nao');
                });
            }}
          >
            Exportar
          </Botao>
        </>
      }
    >
      {(conteudo) => (
        <>
          <Corpo conteudo={conteudo} retiro={retiro} />
          {falha === 'sim' ? <Indisponivel motivo="Não foi possível gerar a planilha agora. Tente de novo." /> : null}
        </>
      )}
    </PaginaDaAba>
  );
}
