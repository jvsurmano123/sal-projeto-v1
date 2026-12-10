import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { Lock } from 'lucide-react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { MapaDeTiles } from '../../cliente-pastagem/componentes/MapaDeTiles.tsx';
import { GradeDeNumeros, Numero, textoDoNumero } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { PastagemDaFazenda, PastoDaFazenda } from '../tipos.ts';

export const prancheta = 'T-230' as const;

function SeloDaLotacao({ lotacao }: { readonly lotacao: PastoDaFazenda['lotacao'] }) {
  if (lotacao === 'vedado') return <SeloDeStatus estado="info" palavra="Vedado" icone={Lock} />;
  if (lotacao === 'sem_base') return <SeloDeStatus estado="info" palavra="Sem base" />;
  return <SeloDeStatus estado={lotacao} />;
}

function pastoParaOMapa(pasto: PastoDaFazenda): PastoDaTelaDePastagem {
  return {
    id: pasto.id,
    nome: pasto.nome,
    retiro: pasto.retiro,
    areaHa: pasto.areaHa ?? 0,
    areaEfetivaHa: 0,
    capim: 'sem base',
    perfilDeCrescimento: '',
    lote: null,
    cabecas: pasto.cabecas,
    capacidadeUa: 0,
    lotacaoUaHa: null,
    suporteUaHa: 0,
    semPesagem: 'nao',
    vedadoHaDias: null,
    ocupadoHaDias: null,
    cochos: 0,
    condicao: 'media',
    nivelDeInfestacao: pasto.invasoras ?? 0,
    perfilDeInvasoras: '',
    aguada: '',
    cerca: '',
    condicaoDaCerca: 'regular',
    poligono: pasto.poligono,
  };
}

const COLUNAS: ReadonlyArray<ColunaDaTabela<PastoDaFazenda>> = [
  { id: 'nome', titulo: 'Pasto', tipo: 'texto', ordenarPor: (linha) => linha.nome, celula: (linha) => linha.nome },
  { id: 'retiro', titulo: 'Retiro', tipo: 'texto', celula: (linha) => linha.retiro },
  {
    id: 'area',
    titulo: 'Área (ha)',
    tipo: 'numero',
    ordenarPor: (linha) => linha.areaHa ?? 0,
    celula: (linha) => (linha.areaHa === null ? 'sem área' : textoDoNumero(linha.areaHa)),
  },
  { id: 'cabecas', titulo: 'Cabeças', tipo: 'numero', celula: (linha) => textoDoNumero(linha.cabecas) },
  {
    id: 'lotacao',
    titulo: 'Lotação × suporte',
    tipo: 'texto',
    celula: (linha) => <SeloDaLotacao lotacao={linha.lotacao} />,
  },
  {
    id: 'invasoras',
    titulo: 'Invasoras (0–5)',
    tipo: 'numero',
    celula: (linha) => linha.invasoras?.toString() ?? 'sem avaliação',
  },
];

function CorpoDaPastagem({ pastagem }: { readonly pastagem: PastagemDaFazenda }) {
  const area = pastagem.pastos.reduce((soma, pasto) => soma + (pasto.areaHa ?? 0), 0);
  const pastos = pastagem.pastos.map(pastoParaOMapa);
  return (
    <>
      <GradeDeNumeros>
        <Numero
          rotulo="Eficiência de área"
          valor={`${String(pastagem.eficienciaPercentual)}%`}
          tom="ok"
          detalhe="área efetiva sobre a total"
        />
        <Numero rotulo="Pastos" valor={String(pastagem.pastos.length)} detalhe={`${textoDoNumero(area)} ha`} />
      </GradeDeNumeros>
      <section aria-label="Mapa dos pastos" className="flex flex-col gap-3 border border-border bg-card p-3">
        <h3 className="font-semibold text-foreground">Mapa dos pastos</h3>
        {pastagem.pastos.some((pasto) => pasto.poligono.length >= 3) ? (
          <MapaDeTiles mapa={pastagem.mapaBase} pastos={pastos} />
        ) : (
          <p className="border border-dashed border-muted-foreground px-3 py-2 text-sm leading-5 text-foreground">
            Sem área desenhada: os pastos ainda não têm geometria.
          </p>
        )}
      </section>
      <TabelaDensa
        rotulo="Pastos da fazenda"
        colunas={COLUNAS}
        linhas={pastagem.pastos}
        chaveDaLinha={(linha) => linha.id}
        busca={{ rotulo: 'Buscar pasto ou retiro', textoDaLinha: (linha) => `${linha.nome} ${linha.retiro}` }}
        contador={(linhas) => `${String(linhas.length)} pastos`}
        vazio="Nenhum pasto encontrado."
        total={(linhas) => ({ area: textoDoNumero(linhas.reduce((soma, linha) => soma + (linha.areaHa ?? 0), 0)) })}
      />
    </>
  );
}

export function TelaPastagem() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerPastagem}
      area="Operação"
      titulo="Pastagem"
      descricao="Pastos, lotação e invasoras."
    >
      {(pastagem) => <CorpoDaPastagem pastagem={pastagem} />}
    </TelaDaFazenda>
  );
}
