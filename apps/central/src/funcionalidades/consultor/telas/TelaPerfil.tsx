import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Escolha, Marcador } from '../../comum';
import { CartaoDaConta, CartaoDaIdentidade } from '../componentes/CartoesDoPerfil.tsx';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { origemDosDados, TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { PerfilDoConsultor } from '../tipos.ts';

export const prancheta = 'T-007' as const;

const TEMAS = [
  { valor: 'aparelho', rotulo: 'Seguir o aparelho' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
];

function CorpoDoPerfil({ perfil }: { readonly perfil: PerfilDoConsultor }) {
  const [tema, setTema] = useState('aparelho');
  const [fotos, setFotos] = useState<'sim' | 'nao'>('sim');
  const [avisos, setAvisos] = useState<'sim' | 'nao'>('sim');
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <CartaoDaIdentidade perfil={perfil} />
      <Cartao titulo="Preferências">
        <Escolha rotulo="Tema" valor={tema} opcoes={TEMAS} aoMudar={setTema} />
        <Marcador
          rotulo="Enviar fotos só no Wi-Fi"
          checked={fotos === 'sim'}
          aoMudar={(marcado) => {
            setFotos(marcado ? 'sim' : 'nao');
          }}
        />
        <Marcador
          rotulo="Receber avisos no celular"
          checked={avisos === 'sim'}
          aoMudar={(marcado) => {
            setAvisos(marcado ? 'sim' : 'nao');
          }}
        />
        <div>
          <Botao
            onClick={() => {
              setAviso('As preferências não foram salvas: ainda não há onde guardá-las.');
            }}
          >
            Salvar preferências
          </Botao>
        </div>
      </Cartao>
      <AvisoDeExemplo mensagem={aviso} />
      <CartaoDaConta perfil={perfil} />
    </>
  );
}

export function TelaPerfil() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo
      ler={exemplos.consultor.lerPerfil}
      origemDe={origemDosDados}
      sobretitulo="Conta"
      titulo="Perfil e preferências"
    >
      {(perfil) => <CorpoDoPerfil perfil={perfil} />}
    </TelaDeExemplo>
  );
}
