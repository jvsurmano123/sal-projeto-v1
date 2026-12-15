import type { DadosDosEncerradosDaTelaDeRebanho } from '@central/aplicacao';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, TabelaDeLeitura, useDadosDaTela } from '../../cliente/index.ts';
import { decimal, inteiro } from '../componentes/formatar.ts';
import { LancadoPelaFazenda } from '../componentes/LancadoPelaFazenda.tsx';

export const prancheta = 'T-213' as const;

function TabelaDosEncerrados(props: { readonly encerrados: DadosDosEncerradosDaTelaDeRebanho['encerrados'] }) {
  return (
    <TabelaDeLeitura
      rotulo="Lotes encerrados"
      chaveDaLinha={(lote) => lote.id}
      vazio="Nenhum lote encerrado."
      linhas={props.encerrados}
      colunas={[
        { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (lote) => `${lote.id} · ${lote.nome}` },
        { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (lote) => lote.pasto },
        { id: 'encerrado', titulo: 'Encerrado', tipo: 'texto', celula: (lote) => lote.encerradoEm },
        { id: 'motivo', titulo: 'Motivo', tipo: 'texto', celula: (lote) => lote.motivo },
        {
          id: 'animais',
          titulo: 'Animais',
          tipo: 'numero',
          celula: (lote) => (lote.zerados > 0 ? `${inteiro(lote.zerados)} zerados` : '0'),
        },
        {
          id: 'gmd',
          titulo: 'GMD ciclo',
          tipo: 'numero',
          celula: (lote) =>
            lote.gmdCicloKg === null ? (
              <span className="text-muted-foreground">sem pesagem</span>
            ) : (
              `${decimal(lote.gmdCicloKg, 2)} kg`
            ),
        },
      ]}
    />
  );
}

export function TelaLotesEncerrados() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.rebanho.encerrados);
  return (
    <PaginaDaAba titulo="Rebanho" leitura={leitura}>
      {(conjunto) => (
        <>
          <LancadoPelaFazenda acao="Reabrir um lote encerrado não é feito por esta tela." />
          <p className="text-sm leading-5 text-muted-foreground">
            Lotes encerrados saem das listas, mas distribuições, mortes, nascimentos e pesagens continuam nos
            relatórios.
          </p>
          <TabelaDosEncerrados encerrados={conjunto.encerrados} />
        </>
      )}
    </PaginaDaAba>
  );
}
