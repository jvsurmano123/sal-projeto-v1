import type { Meta, StoryObj } from '@storybook/react-vite';

import { CartaoDeIndicador, EsqueletoDoCartaoDeIndicador } from './CartaoDeIndicador';

function CartoesCarregando() {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-titulo-2">Carregando</h2>
      <div className="flex max-w-xl gap-4">
        <EsqueletoDoCartaoDeIndicador />
        <EsqueletoDoCartaoDeIndicador />
      </div>
    </section>
  );
}

function CatalogoDoCartao() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Cartões de indicador</h1>
      <div className="flex flex-wrap gap-4">
        <CartaoDeIndicador
          rotulo="Consumo real · out"
          href="#consumo"
          indicador={{
            situacao: 'warning',
            valor: '182',
            unidade: 'g/cab/dia',
            detalhe: { variacao: '−9%', texto: 'vs alvo 200 do PAN' },
          }}
        />
        <CartaoDeIndicador
          rotulo="GMD · últimos 90 dias"
          href="#gmd"
          indicador={{
            situacao: 'ok',
            valor: '0,412',
            unidade: 'kg/cab/dia',
            detalhe: { variacao: '+6%', texto: 'vs mesmo período de 2025' },
          }}
        />
        <CartaoDeIndicador
          rotulo="Lotação · fazenda"
          href="#lotacao"
          indicador={{
            situacao: 'estimated',
            valor: '0,94',
            unidade: 'UA/ha',
            explicacao: '3 de 11 lotes sem pesagem · usa a tabela por categoria',
          }}
        />
        <CartaoDeIndicador
          rotulo="Peso médio · L-21"
          href="#pesagem"
          indicador={{ situacao: 'sem-base', semBase: 'sem pesagem', acao: 'Lançar pesagem' }}
        />
        <CartaoDeIndicador
          rotulo="Núcleo Máxima 40"
          href="#estoque"
          indicador={{
            situacao: 'danger',
            valor: '4',
            unidade: 'dias de estoque',
            detalhe: { texto: '38 sacos · consumo 9,5 sacos/dia' },
          }}
        />
      </div>
      <CartoesCarregando />
    </div>
  );
}

const meta = {
  title: '01 · Design system/07 · Componentes · Dados/Cartões de indicador',
  component: CatalogoDoCartao,
} satisfies Meta<typeof CatalogoDoCartao>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
