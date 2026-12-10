import type { DadosDaProjecaoDaTelaDeEstoque, InsumoDaProjecaoDaTelaDeEstoque } from '@central/aplicacao';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { PaginaDaAba, useDadosDaTela } from '../../cliente/index.ts';
import { AvisosDaProjecao } from '../componentes/AvisosDaProjecao.tsx';
import { GavetaDoCalculo } from '../componentes/GavetaDoCalculo.tsx';
import { ResumoDaProjecao } from '../componentes/ResumoDaProjecao.tsx';
import { TabelaDaProjecao } from '../componentes/TabelaDaProjecao.tsx';

export const prancheta = 'T-251' as const;

function descricaoDe(conteudo: DadosDaProjecaoDaTelaDeEstoque | undefined) {
  if (conteudo === undefined) return undefined;
  return `Calculada do ${conteudo.pan}, da dieta, dos tratos e do calendário sanitário × rebanho projetado × saldo contado. Data de compra pelo estoque de segurança e pelo prazo de entrega de cada insumo (até ${String(conteudo.prazoDoFornecedorDias)} dias).`;
}

export function TelaProjecao() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.estoque.projecaoDeInsumos);
  const [aberto, setAberto] = useState<InsumoDaProjecaoDaTelaDeEstoque | null>(null);
  const { estado } = leitura;
  const pronto = estado.tipo === 'pronta' ? estado.conteudo : undefined;
  return (
    <PaginaDaAba
      titulo="Projeção de insumos"
      descricao={descricaoDe(pronto)}
      acoes={pronto === undefined ? undefined : <ResumoDaProjecao conteudo={pronto} />}
      leitura={leitura}
    >
      {(conteudo) => (
        <>
          <TabelaDaProjecao conteudo={conteudo} aoVerCalculo={setAberto} />
          <AvisosDaProjecao conteudo={conteudo} />
          <p className="text-[13px] leading-[18px] text-muted-foreground">
            Clicar num mês abre o cálculo: categorias × g/cab/dia do PAN × cabeças projetadas. Mês de troca de época usa
            a fórmula das duas épocas.
          </p>
          {aberto === null ? null : (
            <GavetaDoCalculo
              insumo={aberto}
              aoFechar={() => {
                setAberto(null);
              }}
            />
          )}
        </>
      )}
    </PaginaDaAba>
  );
}
