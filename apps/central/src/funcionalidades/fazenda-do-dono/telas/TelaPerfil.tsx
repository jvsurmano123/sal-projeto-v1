import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { Botao } from '@central/ui';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { BotaoSair } from '../../acesso';
import { Cartao, Escolha, Marcador } from '../../comum';
import { AvisoDeExemplo } from '../componentes/AvisoDeExemplo.tsx';
import { TelaDaFazenda, usePermissoes } from '../componentes/TelaDaFazenda.tsx';
import type { PreferenciasDaPessoa } from '../tipos.ts';

export const prancheta = 'T-007' as const;

const NOME_DO_PAPEL: Readonly<Record<PapelDaPessoaNaFazenda, string>> = {
  dono_cliente: 'Dono',
  admin: 'Dono (admin)',
  gerente: 'Gerente',
  capataz: 'Capataz',
  vaqueiro: 'Vaqueiro',
  suplementador: 'Suplementador',
  leitura: 'Só leitura',
};

const TEMAS = [
  { valor: 'aparelho', rotulo: 'Seguir o aparelho' },
  { valor: 'claro', rotulo: 'Claro' },
  { valor: 'escuro', rotulo: 'Escuro' },
];

function CorpoDoPerfil({ preferencias }: { readonly preferencias: PreferenciasDaPessoa }) {
  const { fazenda, age } = usePermissoes();
  const [tema, setTema] = useState('aparelho');
  const [fotos, setFotos] = useState<'sim' | 'nao'>('sim');
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <>
      <Cartao>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-full bg-accent font-semibold text-accent-foreground"
          >
            {preferencias.iniciais}
          </span>
          <p className="text-sm font-semibold">
            {NOME_DO_PAPEL[fazenda.papel]} · {fazenda.nome}
          </p>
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
        <AvisoDeExemplo mensagem={aviso} />
        {age ? (
          <div>
            <Botao
              onClick={() => {
                setAviso('As preferências não foram salvas.');
              }}
            >
              Salvar preferências
            </Botao>
          </div>
        ) : null}
      </Cartao>
      <Cartao titulo="Conta">
        <p className="text-sm text-muted-foreground">
          {preferencias.pendentes} lançamentos aguardando envio. Sair não apaga o que está guardado no aparelho.
        </p>
        <div>
          <BotaoSair />
        </div>
      </Cartao>
    </>
  );
}

export function TelaPerfil() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda ler={exemplos.fazenda.lerPreferencias} area="Conta" titulo="Perfil e preferências">
      {(preferencias) => <CorpoDoPerfil preferencias={preferencias} />}
    </TelaDaFazenda>
  );
}
