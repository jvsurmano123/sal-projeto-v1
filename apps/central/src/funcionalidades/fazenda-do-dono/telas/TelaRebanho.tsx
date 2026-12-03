import { TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { GradeDeNumeros, Numero, textoDoNumero } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { LoteDoRebanho, RebanhoDaFazenda } from '../tipos.ts';

export const prancheta = 'T-210' as const;

const COLUNAS: ReadonlyArray<ColunaDaTabela<LoteDoRebanho>> = [
  { id: 'nome', titulo: 'Lote', tipo: 'texto', ordenarPor: (linha) => linha.nome, celula: (linha) => linha.nome },
  { id: 'categoria', titulo: 'Categoria', tipo: 'texto', celula: (linha) => linha.categoria },
  { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (linha) => linha.pasto },
  {
    id: 'cabecas',
    titulo: 'Cabeças',
    tipo: 'numero',
    ordenarPor: (linha) => linha.cabecas,
    celula: (linha) => textoDoNumero(linha.cabecas),
  },
  {
    id: 'peso',
    titulo: 'Peso médio',
    tipo: 'numero',
    celula: (linha) =>
      linha.pesoMedioKg === null ? (
        <span className="text-muted-foreground">sem pesagem</span>
      ) : (
        `${textoDoNumero(linha.pesoMedioKg)} kg`
      ),
  },
];

function CorpoDoRebanho({ rebanho }: { readonly rebanho: RebanhoDaFazenda }) {
  const total = rebanho.lotes.reduce((soma, lote) => soma + lote.cabecas, 0);
  const semPeso = rebanho.lotes.filter((lote) => lote.pesoMedioKg === null).length;
  return (
    <>
      <GradeDeNumeros>
        <Numero rotulo="Cabeças" valor={textoDoNumero(total)} detalhe={`${String(rebanho.lotes.length)} lotes`} />
        <Numero
          rotulo="Unidades animais"
          valor={`≈ ${textoDoNumero(rebanho.unidadesAnimais)}`}
          detalhe={`${String(semPeso)} lote sem pesagem`}
        />
      </GradeDeNumeros>
      <TabelaDensa
        rotulo="Lotes do rebanho"
        colunas={COLUNAS}
        linhas={rebanho.lotes}
        chaveDaLinha={(linha) => linha.id}
        busca={{
          rotulo: 'Buscar lote ou pasto',
          textoDaLinha: (linha) => `${linha.nome} ${linha.pasto} ${linha.categoria}`,
        }}
        contador={(linhas) =>
          `${String(linhas.length)} lotes · ${textoDoNumero(linhas.reduce((soma, linha) => soma + linha.cabecas, 0))} cab`
        }
        vazio="Nenhum lote encontrado."
        total={(linhas) => ({ cabecas: textoDoNumero(linhas.reduce((soma, linha) => soma + linha.cabecas, 0)) })}
      />
    </>
  );
}

export function TelaRebanho() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerRebanho}
      area="Operação"
      titulo="Rebanho"
      descricao="Lotes, categorias e pesos da fazenda."
    >
      {(rebanho) => <CorpoDoRebanho rebanho={rebanho} />}
    </TelaDaFazenda>
  );
}
