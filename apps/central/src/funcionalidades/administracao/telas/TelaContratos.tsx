import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Numero, textoEmReais } from '../../comum';
import { DetalheDoContrato } from '../componentes/DetalheDoContrato.tsx';
import { FormularioDoContrato } from '../componentes/FormularioDoContrato.tsx';
import { ReajusteDoContrato } from '../componentes/ReajusteDoContrato.tsx';
import { RenovacaoDoContrato } from '../componentes/RenovacaoDoContrato.tsx';
import { TabelaDeContratos } from '../componentes/TabelaDeContratos.tsx';
import { filtrarContratos, rotuloDoPrazoDeRenovacao, type FiltroDoContrato } from '../contratos.ts';
import { useContratos } from '../dados/leituras.ts';
import { useVisaoDoValor, type VisaoDoValor } from '../valorSoDaDiretoria.ts';

export const prancheta = 'T-304' as const;

type Fazendas = { readonly fazendas: ReadonlyArray<FazendaDaCarteira> };
type Janela =
  | { readonly tipo: 'detalhe' | 'editar' | 'renovar' | 'reajustar'; readonly contrato: ContratoLido }
  | { readonly tipo: 'novo' };

type Prazo = { readonly hoje: string; readonly diasDoAviso: number | null };

function SomaDasMensalidades({ vigentes }: { readonly vigentes: ReadonlyArray<ContratoLido> }) {
  const soma = vigentes.reduce((total, { mensalidade }) => total + (mensalidade ?? 0), 0);
  const semValor = vigentes.filter(({ mensalidade }) => mensalidade === null).length;
  const aviso = 'Valor só para a diretoria';
  return (
    <Numero
      rotulo="Mensalidades"
      valor={textoEmReais(soma)}
      unidade="/ mês"
      detalhe={semValor === 0 ? aviso : `${aviso} · ${String(semValor)} sem valor`}
    />
  );
}

function NumerosDosContratos({
  contratos,
  prazo,
  visao,
}: {
  readonly contratos: ReadonlyArray<ContratoLido>;
  readonly prazo: Prazo;
  readonly visao: VisaoDoValor;
}) {
  const vigentes = filtrarContratos(contratos, 'vigentes', prazo);
  const perto = filtrarContratos(contratos, 'perto', prazo).length;
  return (
    <div className={`grid grid-cols-1 gap-4 ${visao === 'com_valor' ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      <Numero
        rotulo={rotuloDoPrazoDeRenovacao(prazo.diasDoAviso)}
        valor={String(perto)}
        unidade={perto === 1 ? 'contrato' : 'contratos'}
        tom={perto > 0 ? 'warning' : 'ok'}
      />
      <Numero rotulo="Contratos vigentes" valor={String(vigentes.length)} />
      {visao === 'com_valor' ? <SomaDasMensalidades vigentes={vigentes} /> : null}
    </div>
  );
}

type Controle = {
  readonly janela: Janela | null;
  readonly abrir: (janela: Janela | null) => void;
};

function JanelaDoContrato(props: Fazendas & Controle & Prazo & { readonly aoGravar: () => void }) {
  const { janela, abrir, fazendas, hoje, diasDoAviso, aoGravar } = props;
  const fechar = () => {
    abrir(null);
  };
  if (janela === null) return null;
  if (janela.tipo === 'detalhe') {
    const { contrato } = janela;
    return (
      <DetalheDoContrato
        {...{ contrato, fazendas, hoje, diasDoAviso }}
        aoFechar={fechar}
        aoEditar={() => {
          abrir({ tipo: 'editar', contrato });
        }}
        aoRenovar={() => {
          abrir({ tipo: 'renovar', contrato });
        }}
        aoReajustar={() => {
          abrir({ tipo: 'reajustar', contrato });
        }}
      />
    );
  }
  const comum = { fazendas, aoFechar: fechar, aoGravar };
  if (janela.tipo === 'renovar') return <RenovacaoDoContrato {...comum} contrato={janela.contrato} />;
  if (janela.tipo === 'reajustar') return <ReajusteDoContrato {...comum} contrato={janela.contrato} hoje={hoje} />;
  return <FormularioDoContrato {...comum} contrato={janela.tipo === 'novo' ? null : janela.contrato} />;
}

function PainelDosContratos(props: Controle & { readonly leitura: ReturnType<typeof useContratos> }) {
  const { gestao } = useCasosDeUso();
  const hoje = gestao.hoje();
  const [filtro, setFiltro] = useState<FiltroDoContrato>('vigentes');
  const visao = useVisaoDoValor();
  const { leitura, janela, abrir } = props;
  return (
    <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os contratos">
      {({ contratos, fazendas, diasDoAviso }) => {
        const prazo = { hoje, diasDoAviso };
        const exibidos = filtrarContratos(contratos, filtro, prazo);
        return (
          <>
            <NumerosDosContratos contratos={contratos} prazo={prazo} visao={visao} />
            <TabelaDeContratos
              {...{ fazendas, hoje, diasDoAviso, filtro, visao }}
              contratos={exibidos}
              aoFiltrar={setFiltro}
              aoAbrir={(contrato) => {
                abrir({ tipo: 'detalhe', contrato });
              }}
            />
            <JanelaDoContrato
              {...{ janela, abrir, fazendas, hoje, diasDoAviso }}
              aoGravar={() => {
                abrir(null);
                leitura.atualizar();
              }}
            />
          </>
        );
      }}
    </ConteudoDaLeitura>
  );
}

export function TelaContratos() {
  const leitura = useContratos();
  const [janela, setJanela] = useState<Janela | null>(null);
  return (
    <MolduraDaPagina>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <CabecalhoDaPagina sobretitulo="Gestão" titulo="Contratos e renovações">
          Um contrato vigente por cliente. O valor só aparece para a diretoria.
        </CabecalhoDaPagina>
        <Botao
          disabled={leitura.situacao.tipo !== 'pronta'}
          onClick={() => {
            setJanela({ tipo: 'novo' });
          }}
        >
          Novo contrato
        </Botao>
      </div>
      <PainelDosContratos leitura={leitura} janela={janela} abrir={setJanela} />
      <p className="text-sm text-muted-foreground">A nota de saúde do cliente ainda não existe aqui.</p>
    </MolduraDaPagina>
  );
}
