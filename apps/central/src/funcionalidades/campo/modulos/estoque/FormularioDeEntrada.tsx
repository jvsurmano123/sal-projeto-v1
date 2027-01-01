import { RodapeDoFormulario } from '@central/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import { calculoDaEntrada, fatoDaEntrada, type ValoresDaEntrada } from './apoio/calculosDaEntrada.ts';
import { CamposDaEntrada } from './apoio/CamposDaEntrada.tsx';
import { ErroDoSalvar, MoldeDoEstoque } from './apoio/MoldeDoEstoque.tsx';
import { numero } from '../../componentes/formatos.ts';
import { SemInsumos } from './apoio/SemInsumos.tsx';
import { usePermissaoDaContagem } from './apoio/usePermissaoDaContagem.ts';
import { useSalvarNoEstoque } from './apoio/useSalvarNoEstoque.ts';
import { faltaEncurtar } from '../../componentes/limiteDoTexto.ts';

export const prancheta = 'T-530' as const;

export function FormularioDeEntrada() {
  const { fazendaId, campo } = useFazendaNoCampo();
  const navegar = useNavigate();
  const { liberada } = usePermissaoDaContagem();
  const { situacao, salvar } = useSalvarNoEstoque();
  const { foto } = campo;
  const [valores, setValores] = useState<ValoresDaEntrada>({
    insumoId: foto.insumos[0]?.id ?? '',
    embalagemId: null,
    quantidade: '',
    observacao: '',
  });
  const calculo = calculoDaEntrada(foto, valores);
  if (calculo === undefined) return <SemInsumos titulo="Entrada de estoque" />;
  const fato = fatoDaEntrada(calculo, valores.observacao);
  const oQueFalta = fato === undefined ? 'Informe a quantidade' : faltaEncurtar(valores.observacao);

  return (
    <MoldeDoEstoque
      aba="entrada"
      contagemLiberada={liberada}
      rodape={
        <RodapeDoFormulario
          rotulo="Salvar entrada"
          aoSalvar={() => {
            if (fato !== undefined) void salvar([fato], () => `Salvo · ${numero(calculo.quilos ?? 0, 1)} kg`);
          }}
          aoFalar={() => void navegar(`/campo/${fazendaId}/voz?tela=estoque`)}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
          carregando={situacao.tipo === 'salvando'}
          {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
        />
      }
    >
      <CamposDaEntrada
        insumos={foto.insumos}
        embalagens={foto.embalagens.filter(({ insumoId }) => insumoId === calculo.insumo.id)}
        valores={valores}
        calculo={calculo}
        aoMudar={(parte) => {
          setValores({ ...valores, ...parte });
        }}
      />
      <ErroDoSalvar situacao={situacao} />
    </MoldeDoEstoque>
  );
}
