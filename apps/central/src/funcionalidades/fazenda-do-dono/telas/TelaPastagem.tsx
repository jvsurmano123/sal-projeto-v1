import { SeloDeStatus, TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { Lock } from 'lucide-react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { GradeDeNumeros, Numero, textoDoNumero } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { PastagemDaFazenda, PastoDaFazenda } from '../tipos.ts';

export const prancheta = 'T-230' as const;

function SeloDaLotacao({ lotacao }: { readonly lotacao: PastoDaFazenda['lotacao'] }) {
  if (lotacao === 'vedado') return <SeloDeStatus estado="info" palavra="Vedado" icone={Lock} />;
  if (lotacao === 'sem_entrega') return <SeloDeStatus estado="info" palavra="Sem versão entregue" />;
  return <SeloDeStatus estado={lotacao} />;
}

const COLUNAS: ReadonlyArray<ColunaDaTabela<PastoDaFazenda>> = [
  { id: 'nome', titulo: 'Pasto', tipo: 'texto', ordenarPor: (linha) => linha.nome, celula: (linha) => linha.nome },
  { id: 'retiro', titulo: 'Retiro', tipo: 'texto', celula: (linha) => linha.retiro },
  {
    id: 'area',
    titulo: 'Área (ha)',
    tipo: 'numero',
    ordenarPor: (linha) => linha.areaHa,
    celula: (linha) => textoDoNumero(linha.areaHa),
  },
  { id: 'cabecas', titulo: 'Cabeças', tipo: 'numero', celula: (linha) => textoDoNumero(linha.cabecas) },
  {
    id: 'lotacao',
    titulo: 'Suporte entregue',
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
  const area = pastagem.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0);
  return (
    <>
      {pastagem.versaoEntregue === null ? (
        <p className="border border-dashed border-muted-foreground bg-status-estimated-soft px-3 py-2 text-sm leading-5 text-foreground">
          O mapa mostra os pastos ao vivo. A carga suporte e o planejamento alimentar aparecem aqui só depois da
          primeira entrega do consultor (D-352).
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Carga suporte da versão entregue: <strong className="text-foreground">{pastagem.versaoEntregue}</strong>
        </p>
      )}
      <GradeDeNumeros>
        <Numero
          rotulo="Eficiência de área"
          valor={`${String(pastagem.eficienciaPercentual)}%`}
          tom="ok"
          detalhe="área efetiva sobre a total"
        />
        <Numero rotulo="Pastos" valor={String(pastagem.pastos.length)} detalhe={`${textoDoNumero(area)} ha`} />
      </GradeDeNumeros>
      <TabelaDensa
        rotulo="Pastos da fazenda"
        colunas={COLUNAS}
        linhas={pastagem.pastos}
        chaveDaLinha={(linha) => linha.id}
        busca={{ rotulo: 'Buscar pasto ou retiro', textoDaLinha: (linha) => `${linha.nome} ${linha.retiro}` }}
        contador={(linhas) => `${String(linhas.length)} pastos`}
        vazio="Nenhum pasto encontrado."
        total={(linhas) => ({ area: textoDoNumero(linhas.reduce((soma, linha) => soma + linha.areaHa, 0)) })}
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
