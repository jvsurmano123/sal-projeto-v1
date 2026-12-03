import { Botao } from '@central/ui';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { ConteudoDaLeitura, Marcador, SeloDeExemplo, useLeitura } from '../../comum';
import { CAMINHO_DE_ENTRAR } from '../caminhos';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';

export const prancheta = 'T-006' as const;

type Aceite = 'pendente' | 'marcado' | 'aceito';

export function TelaTermoDeUso() {
  const { exemplos } = useCasosDeUso();
  const leitura = useLeitura(exemplos.acesso.lerTermo);
  const [aceite, setAceite] = useState<Aceite>('pendente');
  return (
    <MolduraDeAcesso>
      <ConteudoDaLeitura leitura={leitura} rotulo="Carregando o termo">
        {(termo) => (
          <div className="flex flex-col gap-4">
            <CabecalhoDeAcesso titulo="Antes de começar">{termo.resumo}</CabecalhoDeAcesso>
            <SeloDeExemplo />
            <p className="text-sm text-muted-foreground">Termo de uso, {termo.versao}</p>
            {termo.paragrafos.map((paragrafo) => (
              <p key={paragrafo} className="text-sm leading-5">
                {paragrafo}
              </p>
            ))}
            <Marcador
              rotulo="Li e aceito o termo de uso (obrigatório)"
              checked={aceite !== 'pendente'}
              aoMudar={(marcado) => {
                setAceite(marcado ? 'marcado' : 'pendente');
              }}
            />
            {aceite === 'aceito' ? (
              <p role="status" className="text-sm font-medium">
                Exemplo: nada foi gravado. O aceite ainda não é registrado.
              </p>
            ) : null}
            <Botao
              className="h-12"
              disabled={aceite === 'pendente'}
              onClick={() => {
                setAceite('aceito');
              }}
            >
              Aceitar e continuar
            </Botao>
            <Link
              to={CAMINHO_DE_ENTRAR}
              className="flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline"
            >
              Agora não
            </Link>
          </div>
        )}
      </ConteudoDaLeitura>
    </MolduraDeAcesso>
  );
}
