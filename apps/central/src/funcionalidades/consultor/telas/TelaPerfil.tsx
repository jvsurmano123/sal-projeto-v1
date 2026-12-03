import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { BotaoSair, usePapeisDaSessao } from '../../acesso';
import { CAMINHOS_DA_MAXIMA, LinkComoBotao } from '../../casca';
import { Cartao, Escolha, Marcador } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDeExemplo } from '../componentes/TelaDeExemplo.tsx';
import type { PerfilDoConsultor } from '../tipos.ts';

export const prancheta = 'T-007' as const;

const TEMAS = [
  { valor: 'aparelho', rotulo: 'Seguir o aparelho' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
];

function CorpoDoPerfil({ perfil }: { readonly perfil: PerfilDoConsultor }) {
  const papeis = usePapeisDaSessao();
  const [tema, setTema] = useState('aparelho');
  const [fotos, setFotos] = useState<'sim' | 'nao'>('sim');
  const [avisos, setAvisos] = useState<'sim' | 'nao'>('sim');
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <Cartao>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-full bg-accent font-semibold text-accent-foreground"
          >
            {perfil.iniciais}
          </span>
          <div className="flex flex-col text-sm">
            <span className="font-semibold">{perfil.nome}</span>
            <span className="text-muted-foreground">
              {perfil.funcao} · papéis: {papeis.join(', ')}
            </span>
          </div>
        </div>
      </Cartao>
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
              setAviso('As preferências não foram salvas.');
            }}
          >
            Salvar preferências
          </Botao>
        </div>
      </Cartao>
      <AvisoDeExemplo mensagem={aviso} />
      <Cartao titulo="Conta">
        <p className="text-sm text-muted-foreground">
          {perfil.pendentes} lançamentos aguardando envio. Sair não apaga o que está guardado no aparelho.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <LinkComoBotao para={CAMINHOS_DA_MAXIMA.agentes}>Agentes conectados</LinkComoBotao>
          <BotaoSair />
        </div>
      </Cartao>
    </>
  );
}

export function TelaPerfil() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDeExemplo ler={exemplos.consultor.lerPerfil} sobretitulo="Conta" titulo="Perfil e preferências">
      {(perfil) => <CorpoDoPerfil perfil={perfil} />}
    </TelaDeExemplo>
  );
}
