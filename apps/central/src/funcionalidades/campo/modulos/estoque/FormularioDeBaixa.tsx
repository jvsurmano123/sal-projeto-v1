import { RodapeDoFormulario } from '@central/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { faltaNaBaixa, fatoDaBaixa, type ValoresDaBaixa } from './apoio/calculosDaBaixa.ts';
import { CamposDaBaixa } from './apoio/CamposDaBaixa.tsx';
import { ErroDoSalvar, MoldeDoEstoque } from './apoio/MoldeDoEstoque.tsx';
import { SemInsumos } from './apoio/SemInsumos.tsx';
import { usePermissaoDaContagem } from './apoio/usePermissaoDaContagem.ts';
import { useSalvarNoEstoque } from './apoio/useSalvarNoEstoque.ts';

export const prancheta = 'T-531' as const;

export function FormularioDeBaixa() {
  const { fazendaId, campo } = useFazendaNoCampo();
  const navegar = useNavigate();
  const { liberada } = usePermissaoDaContagem();
  const { situacao, salvar } = useSalvarNoEstoque();
  const { insumos } = campo.foto;
  const [valores, setValores] = useState<ValoresDaBaixa>({
    itens: insumos[0] === undefined ? [] : [{ insumoId: insumos[0].id, quilos: '' }],
    motivo: '',
  });
  if (insumos.length === 0) return <SemInsumos titulo="Baixa de estoque" />;
  const oQueFalta = faltaNaBaixa(valores);

  return (
    <MoldeDoEstoque
      aba="baixa"
      contagemLiberada={liberada}
      rodape={
        <RodapeDoFormulario
          rotulo="Salvar baixa"
          aoSalvar={() => void salvar([fatoDaBaixa(valores)], () => 'Baixa salva')}
          aoFalar={() => void navegar(`/campo/${fazendaId}/voz?tela=estoque`)}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
          carregando={situacao.tipo === 'salvando'}
          {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
        />
      }
    >
      <CamposDaBaixa insumos={insumos} valores={valores} aoMudar={setValores} />
      <ErroDoSalvar situacao={situacao} />
    </MoldeDoEstoque>
  );
}
