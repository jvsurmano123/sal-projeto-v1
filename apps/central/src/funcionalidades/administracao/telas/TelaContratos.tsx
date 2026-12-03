import type { ContratoLido, FazendaDaCarteira } from '@central/aplicacao';
import { diasAteRenovar, estaPertoDeRenovar } from '@central/dominio';
import { Botao, SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { CabecalhoDaPagina, MolduraDaPagina } from '../../casca';
import { ConteudoDaLeitura, Filtros, GradeDeNumeros, Numero, textoDoDia, textoEmReais, Vazio } from '../../comum';
import { FormularioDoContrato } from '../componentes/FormularioDoContrato.tsx';
import { RenovacaoDoContrato } from '../componentes/RenovacaoDoContrato.tsx';
import { useContratos } from '../dados/leituras.ts';
import { ROTULO_DA_FREQUENCIA, ROTULO_DA_RENOVACAO } from '../textos.ts';

export const prancheta = 'T-304' as const;

type Filtro = 'vigentes' | 'perto' | 'encerrados';
type Fazendas = { readonly fazendas: ReadonlyArray<FazendaDaCarteira> };
type Janela = { readonly tipo: 'editar' | 'renovar'; readonly contrato: ContratoLido } | { readonly tipo: 'novo' };

const FILTROS = [
  { valor: 'vigentes', rotulo: 'Vigentes' },
  { valor: 'perto', rotulo: 'Vencem em 90 dias' },
  { valor: 'encerrados', rotulo: 'Encerrados' },
] as const;

function filtrar(contratos: ReadonlyArray<ContratoLido>, filtro: Filtro, hoje: string) {
  if (filtro === 'encerrados') return contratos.filter(({ situacao }) => situacao === 'encerrado');
  const vigentes = contratos.filter(({ situacao }) => situacao === 'vigente');
  return filtro === 'vigentes' ? vigentes : vigentes.filter(({ fim }) => estaPertoDeRenovar(fim, hoje));
}

function NumerosDosContratos({
  contratos,
  hoje,
}: {
  readonly contratos: ReadonlyArray<ContratoLido>;
  readonly hoje: string;
}) {
  const vigentes = filtrar(contratos, 'vigentes', hoje);
  const perto = filtrar(contratos, 'perto', hoje).length;
  const soma = vigentes.reduce((total, { mensalidade }) => total + (mensalidade ?? 0), 0);
  const semValor = vigentes.filter(({ mensalidade }) => mensalidade === null).length;
  const detalhe = semValor === 0 ? 'por mês' : `por mês · ${String(semValor)} sem valor`;
  return (
    <GradeDeNumeros>
      <Numero rotulo="Contratos vigentes" valor={String(vigentes.length)} />
      <Numero rotulo="Vencem em 90 dias" valor={String(perto)} tom={perto > 0 ? 'warning' : 'ok'} />
      <Numero rotulo="Mensalidades" valor={textoEmReais(soma)} detalhe={detalhe} />
    </GradeDeNumeros>
  );
}

function SeloDaRenovacao({ contrato, hoje }: { readonly contrato: ContratoLido; readonly hoje: string }) {
  if (contrato.situacao === 'encerrado') return <SeloDeStatus estado="offline" palavra="Encerrado" />;
  const dias = diasAteRenovar(contrato.fim, hoje);
  if (dias < 0) return <SeloDeStatus estado="danger" palavra={`Venceu há ${String(-dias)} dias`} />;
  const estado = estaPertoDeRenovar(contrato.fim, hoje) ? 'warning' : 'ok';
  return <SeloDeStatus estado={estado} palavra={`Vence em ${String(dias)} dias`} />;
}

function CartaoDoContrato(
  props: Fazendas & {
    readonly contrato: ContratoLido;
    readonly hoje: string;
    readonly aoAbrir: (janela: Janela) => void;
  },
) {
  const { contrato, fazendas, aoAbrir } = props;
  const cliente = fazendas.find(({ clienteId }) => clienteId === contrato.clienteId)?.clienteNome ?? 'Cliente';
  const cobertas = contrato.fazendas.map(({ fazendaId, frequencia }) => {
    const nome = fazendas.find((fazenda) => fazenda.fazendaId === fazendaId)?.nome ?? 'Fazenda';
    return `${nome}: ${ROTULO_DA_FREQUENCIA[frequencia].toLowerCase()}`;
  });
  return (
    <li className="flex flex-col gap-3 border-t border-border px-4 py-4 md:grid md:grid-cols-[2fr_2fr_1fr_auto_auto] md:items-center">
      <span>
        <span className="block font-semibold">{cliente}</span>
        <span className="text-sm text-muted-foreground">{cobertas.join(' · ')}</span>
      </span>
      <span className="text-sm">
        {textoDoDia(contrato.inicio)} a {textoDoDia(contrato.fim)}
        <span className="block text-muted-foreground">{ROTULO_DA_RENOVACAO[contrato.renovacao]}</span>
      </span>
      <span className="text-sm tabular-nums">
        {contrato.mensalidade === null ? 'sem valor' : `${textoEmReais(contrato.mensalidade)} / mês`}
      </span>
      <SeloDaRenovacao contrato={contrato} hoje={props.hoje} />
      {contrato.situacao === 'encerrado' ? null : (
        <span className="flex flex-wrap gap-2">
          <Botao
            variante="secundario"
            onClick={() => {
              aoAbrir({ tipo: 'editar', contrato });
            }}
          >
            Editar
          </Botao>
          <Botao
            variante="secundario"
            onClick={() => {
              aoAbrir({ tipo: 'renovar', contrato });
            }}
          >
            Renovar
          </Botao>
        </span>
      )}
    </li>
  );
}

function JanelaDoContrato(
  props: Fazendas & { readonly janela: Janela; readonly aoFechar: () => void; readonly aoGravar: () => void },
) {
  const { janela, ...resto } = props;
  if (janela.tipo === 'renovar') return <RenovacaoDoContrato {...resto} contrato={janela.contrato} />;
  return <FormularioDoContrato {...resto} contrato={janela.tipo === 'novo' ? null : janela.contrato} />;
}

function PainelDosContratos({ leitura }: { readonly leitura: ReturnType<typeof useContratos> }) {
  const { gestao } = useCasosDeUso();
  const hoje = gestao.hoje();
  const [filtro, setFiltro] = useState<Filtro>('vigentes');
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => {
    setJanela(null);
  };
  return (
    <ConteudoDaLeitura leitura={leitura} rotulo="Carregando os contratos">
      {({ contratos, fazendas }) => (
        <>
          <NumerosDosContratos contratos={contratos} hoje={hoje} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Filtros rotulo="Filtrar contratos" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
            <Botao
              onClick={() => {
                setJanela({ tipo: 'novo' });
              }}
            >
              Novo contrato
            </Botao>
          </div>
          {filtrar(contratos, filtro, hoje).length === 0 ? (
            <Vazio titulo="Nenhum contrato aqui">Cadastre o primeiro contrato.</Vazio>
          ) : (
            <ul className="border border-t-0 border-border bg-card">
              {filtrar(contratos, filtro, hoje).map((contrato) => (
                <CartaoDoContrato key={contrato.id} {...{ contrato, fazendas, hoje }} aoAbrir={setJanela} />
              ))}
            </ul>
          )}
          {janela === null ? null : (
            <JanelaDoContrato
              janela={janela}
              fazendas={fazendas}
              aoFechar={fechar}
              aoGravar={() => {
                fechar();
                leitura.atualizar();
              }}
            />
          )}
        </>
      )}
    </ConteudoDaLeitura>
  );
}

export function TelaContratos() {
  const leitura = useContratos();
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina sobretitulo="Gestão" titulo="Contratos e renovações">
        Um contrato vigente por cliente. O valor só aparece para gestor e diretoria.
      </CabecalhoDaPagina>
      <PainelDosContratos leitura={leitura} />
      <p className="text-sm text-muted-foreground">
        O PDF assinado e a nota de saúde do cliente ainda não existem aqui.
      </p>
    </MolduraDaPagina>
  );
}
