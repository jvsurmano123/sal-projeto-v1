import { TabelaDensa, type ColunaDaTabela } from '@central/ui';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { textoDoNumero } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { PlanoTaticoDaFazenda, SistemaDoPlano } from '../tipos.ts';

export const prancheta = 'T-240' as const;

const COLUNAS: ReadonlyArray<ColunaDaTabela<SistemaDoPlano>> = [
  { id: 'nome', titulo: 'Sistema', tipo: 'texto', celula: (linha) => linha.nome },
  { id: 'planejado', titulo: 'Planejado (cab)', tipo: 'numero', celula: (linha) => textoDoNumero(linha.planejado) },
  { id: 'realizado', titulo: 'Realizado (cab)', tipo: 'numero', celula: (linha) => textoDoNumero(linha.realizado) },
  {
    id: 'percentual',
    titulo: 'Realizado ÷ plano',
    tipo: 'numero',
    celula: (linha) =>
      linha.planejado === 0 ? '—' : `${String(Math.round((linha.realizado / linha.planejado) * 100))}%`,
  },
  { id: 'etapa', titulo: 'Próxima etapa', tipo: 'texto', celula: (linha) => linha.proximaEtapa },
];

export function TelaPlanoTatico() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerPlanoTatico}
      area="Operação"
      titulo="Plano Tático"
      descricao="O que foi planejado e o que já aconteceu."
    >
      {(plano: PlanoTaticoDaFazenda) => (
        <>
          <p className="text-sm text-muted-foreground">Vigência: {plano.vigencia}</p>
          <TabelaDensa
            rotulo="Sistemas do plano tático"
            colunas={COLUNAS}
            linhas={plano.sistemas}
            chaveDaLinha={(linha) => linha.id}
            busca={{ rotulo: 'Buscar sistema', textoDaLinha: (linha) => linha.nome }}
            contador={(linhas) => `${String(linhas.length)} sistemas`}
            vazio="Nenhum sistema no plano."
          />
        </>
      )}
    </TelaDaFazenda>
  );
}
