import type { LoteNaRevisao, SexoNoAppAtual } from '@central/aplicacao';
import type { CategoriaAnimal } from '@central/dominio';
import { SeloDeStatus } from '@central/ui';
import { useState } from 'react';
import {
  CATEGORIAS_NA_TELA,
  categoriaNaTela,
  detalheDoLote,
  mensagemDaGravacao,
  revisadoPor,
  ROTULO_DO_SEXO,
} from '../textos.ts';
import { CabecalhoDaColuna, CelulaDaLinha, NoAppAtual, TextoDaSituacao } from './PartesDaRevisao.tsx';
import { Seletor } from './Seletor.tsx';

export type AoEscolherCategoria = (
  loteId: string,
  categoria: CategoriaAnimal,
) => Promise<{ readonly ok: true } | { readonly ok: false; readonly codigo: string }>;

type Gravacao =
  { readonly tipo: 'parada' } | { readonly tipo: 'gravando' } | { readonly tipo: 'falhou'; readonly codigo: string };

const SEXOS: ReadonlyArray<SexoNoAppAtual> = ['macho', 'femea'];

function ehSexo(valor: string): valor is SexoNoAppAtual {
  return SEXOS.some((sexo) => sexo === valor);
}

function sexoInicial(lote: LoteNaRevisao): SexoNoAppAtual | undefined {
  if (lote.situacao.tipo === 'revisado') return categoriaNaTela(lote.situacao.categoria)?.sexo;
  return lote.noAppAtual.sexo;
}

function SituacaoDoLote(props: {
  readonly lote: LoteNaRevisao;
  readonly sexo: SexoNoAppAtual | undefined;
  readonly gravacao: Gravacao;
}) {
  const { lote, sexo, gravacao } = props;
  if (lote.situacao.tipo === 'revisado') {
    return <SeloDeStatus estado="ok" palavra={revisadoPor(lote.situacao.revisorNome, lote.situacao.revisadoNoDia)} />;
  }
  if (gravacao.tipo === 'gravando') return <TextoDaSituacao tom="neutro" texto="Gravando…" />;
  if (gravacao.tipo === 'falhou') return <TextoDaSituacao tom="erro" texto={mensagemDaGravacao(gravacao.codigo)} />;
  if (sexo === undefined) return <TextoDaSituacao tom="neutro" texto="Falta categoria e sexo" />;
  return (
    <TextoDaSituacao
      tom="falta"
      texto="Falta a categoria"
      detalhe={lote.noAppAtual.pesoMedioEmKg === undefined ? 'Sem peso: vai usar o peso de referência (≈)' : undefined}
    />
  );
}

function LinhaDoLote(props: { readonly lote: LoteNaRevisao; readonly aoEscolherCategoria: AoEscolherCategoria }) {
  const { lote } = props;
  const [sexo, setSexo] = useState(sexoInicial(lote));
  const [gravacao, setGravacao] = useState<Gravacao>({ tipo: 'parada' });
  const revisado = lote.situacao.tipo === 'revisado';
  const categoria = lote.situacao.tipo === 'revisado' ? lote.situacao.categoria : '';
  const opcoes = CATEGORIAS_NA_TELA.filter((candidata) => sexo === undefined || candidata.sexo === sexo).map(
    (candidata) => ({ valor: candidata.categoria, rotulo: candidata.rotulo }),
  );
  const escolher = async (valor: string) => {
    const escolhida = CATEGORIAS_NA_TELA.find((candidata) => candidata.categoria === valor);
    if (escolhida === undefined) return;
    setSexo(escolhida.sexo);
    setGravacao({ tipo: 'gravando' });
    const gravado = await props.aoEscolherCategoria(lote.loteId, escolhida.categoria);
    setGravacao(gravado.ok ? { tipo: 'parada' } : { tipo: 'falhou', codigo: gravado.codigo });
  };
  const disponibilidade = revisado ? 'travado' : gravacao.tipo === 'gravando' ? 'gravando' : 'livre';
  return (
    <tr>
      <CelulaDaLinha>
        <NoAppAtual titulo={`"${lote.noAppAtual.nome}"`} detalhe={detalheDoLote(lote.noAppAtual)} />
      </CelulaDaLinha>
      <CelulaDaLinha>
        <Seletor
          rotulo={`Categoria na Central de ${lote.noAppAtual.nome}`}
          valor={categoria}
          textoVazio="Escolha a categoria"
          opcoes={opcoes}
          aparencia={!revisado && sexo !== undefined && gravacao.tipo !== 'gravando' ? 'invalido' : 'padrao'}
          disponibilidade={disponibilidade}
          aoEscolher={(valor) => void escolher(valor)}
        />
      </CelulaDaLinha>
      <CelulaDaLinha>
        <Seletor
          rotulo={`Sexo de ${lote.noAppAtual.nome}`}
          valor={sexo ?? ''}
          textoVazio="Escolha"
          opcoes={SEXOS.map((valor) => ({ valor, rotulo: ROTULO_DO_SEXO[valor] }))}
          disponibilidade={revisado ? 'travado' : 'livre'}
          aoEscolher={(valor) => {
            if (ehSexo(valor)) setSexo(valor);
          }}
        />
      </CelulaDaLinha>
      <CelulaDaLinha>
        <SituacaoDoLote lote={lote} sexo={sexo} gravacao={gravacao} />
      </CelulaDaLinha>
    </tr>
  );
}

export function TabelaDosLotes(props: {
  readonly lotes: ReadonlyArray<LoteNaRevisao>;
  readonly aoEscolherCategoria: AoEscolherCategoria;
}) {
  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr>
          <CabecalhoDaColuna largura="w-[328px]">No app atual</CabecalhoDaColuna>
          <CabecalhoDaColuna largura="w-[236px]">Categoria na Central</CabecalhoDaColuna>
          <CabecalhoDaColuna largura="w-[136px]">Sexo</CabecalhoDaColuna>
          <CabecalhoDaColuna>Situação</CabecalhoDaColuna>
        </tr>
      </thead>
      <tbody>
        {props.lotes.map((lote) => (
          <LinhaDoLote key={lote.loteId} lote={lote} aoEscolherCategoria={props.aoEscolherCategoria} />
        ))}
      </tbody>
    </table>
  );
}
