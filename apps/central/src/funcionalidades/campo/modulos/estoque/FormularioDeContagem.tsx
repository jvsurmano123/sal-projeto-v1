import { RodapeDoFormulario } from '@central/ui';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { EstadoDoCampo } from '../../componentes/EstadoDoCampo.tsx';
import { TelaDoCampo } from '../../componentes/TelaDoCampo.tsx';
import { useFazendaNoCampo } from '../../dados/fazendaNoCampo.tsx';
import {
  fatosDaContagem,
  resumoDaContagem,
  rotuloDaContagem,
  type EntradaDaContagem,
} from './apoio/calculosDaContagem.ts';
import { LinhaDaContagem } from './apoio/LinhaDaContagem.tsx';
import { ErroDoSalvar, MoldeDoEstoque } from './apoio/MoldeDoEstoque.tsx';
import { usePermissaoDaContagem } from './apoio/usePermissaoDaContagem.ts';
import { useSalvarNoEstoque } from './apoio/useSalvarNoEstoque.ts';

export const prancheta = 'T-532' as const;

function SemPermissaoDeContar() {
  return (
    <TelaDoCampo titulo="Contagem de estoque">
      <EstadoDoCampo icone={ShieldAlert} titulo="Seu perfil não faz contagem" tom="aviso">
        A contagem de estoque é feita pelo gerente ou pelo administrador. Você pode lançar entrada e baixa.
      </EstadoDoCampo>
    </TelaDoCampo>
  );
}

export function FormularioDeContagem() {
  const { fazendaId, campo } = useFazendaNoCampo();
  const navegar = useNavigate();
  const { liberada, comAprovacao } = usePermissaoDaContagem();
  const { situacao, salvar } = useSalvarNoEstoque();
  const [entradas, setEntradas] = useState<Readonly<Record<string, EntradaDaContagem>>>({});
  if (!liberada) return <SemPermissaoDeContar />;
  const resumo = resumoDaContagem(campo.foto.insumos, entradas);
  const { oQueFalta } = resumo;
  const destino = comAprovacao ? 'com_aprovacao' : 'direto';

  return (
    <MoldeDoEstoque
      aba="contagem"
      contagemLiberada
      rodape={
        <RodapeDoFormulario
          rotulo={rotuloDaContagem(resumo, destino)}
          aoSalvar={() =>
            void salvar(fatosDaContagem(resumo.ajustes), (final) =>
              final === 'com_aprovacao' ? 'Enviado para aprovação' : 'Contagem salva',
            )
          }
          aoFalar={() => void navegar(`/campo/${fazendaId}/voz?tela=estoque`)}
          {...(oQueFalta === undefined ? {} : { oQueFalta })}
          carregando={situacao.tipo === 'salvando'}
          {...(situacao.tipo === 'salvo' ? { confirmacao: situacao.texto } : {})}
        />
      }
    >
      <p className="text-base leading-5">
        Conte o que tem no depósito. O saldo passa a ser o valor contado
        {comAprovacao ? (
          <>
            {' '}
            e a diferença vai para a <strong>aprovação do gerente ou do dono</strong>.
          </>
        ) : (
          '.'
        )}
      </p>
      {resumo.linhas.map(({ insumo, entrada, contado }) => (
        <LinhaDaContagem
          key={insumo.id}
          insumo={insumo}
          entrada={entrada}
          contado={contado}
          aoMudar={(parte) => {
            setEntradas({ ...entradas, [insumo.id]: { ...entrada, ...parte } });
          }}
        />
      ))}
      <p className="text-base leading-5">
        Funciona sem sinal: a contagem fica guardada no aparelho e é enviada quando tiver internet.
      </p>
      <ErroDoSalvar situacao={situacao} />
    </MoldeDoEstoque>
  );
}
