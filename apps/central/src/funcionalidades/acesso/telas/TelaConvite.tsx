import { Botao } from '@central/ui';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Cartao, Entrada, SeloDeExemplo, useLeitura } from '../../comum';
import { CAMINHO_DE_ENTRAR, CAMINHOS_DE_EXEMPLO_DO_ACESSO } from '../caminhos';
import { AvisoDeAcesso } from '../componentes/AvisoDeAcesso';
import { CabecalhoDeAcesso, MolduraDeAcesso } from '../componentes/MolduraDeAcesso';
import type { ConviteDeExemplo } from '../portas.ts';

export const prancheta = 'T-005' as const;

const SECUNDARIO =
  'flex h-12 items-center justify-center border border-input bg-card text-sm font-medium text-foreground hover:border-foreground hover:bg-secondary';
const LINK = 'flex min-h-11 items-center justify-center text-sm font-medium text-primary hover:underline';

export function TelaPedirConvite() {
  const [codigo, setCodigo] = useState('');
  const navegar = useNavigate();
  return (
    <MolduraDeAcesso>
      <CabecalhoDeAcesso titulo="Falta o convite">
        Quem entra na Central é convidado pelo dono da fazenda ou pela Máxima.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <SeloDeExemplo />
        <Entrada rotulo="Código do convite" placeholder="K7P-2QX" valor={codigo} aoMudar={setCodigo} />
        <Botao
          className="h-12 justify-center"
          disabled={codigo.trim() === ''}
          onClick={() => {
            void navegar(`${CAMINHOS_DE_EXEMPLO_DO_ACESSO.convite}/${encodeURIComponent(codigo.trim())}`);
          }}
        >
          Usar convite
        </Botao>
        <Cartao titulo="Não tem convite?">
          <p className="text-sm">Peça ao dono da fazenda ou à sua consultora da Máxima.</p>
        </Cartao>
        <Link to={CAMINHO_DE_ENTRAR} className={LINK}>
          Voltar para entrar
        </Link>
      </div>
    </MolduraDeAcesso>
  );
}

function ConviteAberto({ convite }: { readonly convite: ConviteDeExemplo }) {
  const [resposta, setResposta] = useState<'nenhuma' | 'aceito'>('nenhuma');
  return (
    <>
      <CabecalhoDeAcesso titulo={`${convite.quemConvidou} convidou você`}>
        O convite não muda você de fazenda: se já está em outra, fale com o dono.
      </CabecalhoDeAcesso>
      <div className="flex flex-col gap-4 pt-4 md:pt-0">
        <SeloDeExemplo />
        <Cartao>
          <p className="text-sm text-muted-foreground">Fazenda</p>
          <p className="font-semibold">{convite.fazenda}</p>
          <p className="text-sm text-muted-foreground">Seu papel</p>
          <p className="font-semibold">{convite.papel}</p>
          <p className="text-sm text-muted-foreground">
            Vale até {convite.validade} · só para {convite.celular}
          </p>
        </Cartao>
        {resposta === 'aceito' ? (
          <p role="status" className="text-sm font-medium">
            Exemplo: nada foi gravado. O convite ainda não dá acesso.
          </p>
        ) : null}
        <Botao
          className="h-12 justify-center"
          onClick={() => {
            setResposta('aceito');
          }}
        >
          Aceitar e entrar
        </Botao>
        <Link to={CAMINHO_DE_ENTRAR} className={SECUNDARIO}>
          Não sou eu
        </Link>
      </div>
    </>
  );
}

export function TelaConvite() {
  const { codigo = '' } = useParams();
  const { exemplos } = useCasosDeUso();
  const { situacao } = useLeitura(useCallback(() => exemplos.acesso.lerConvite(codigo), [exemplos, codigo]));
  return (
    <MolduraDeAcesso>
      {situacao.tipo === 'pronta' ? <ConviteAberto convite={situacao.valor} /> : null}
      {situacao.tipo === 'falhou' ? (
        <div className="flex flex-col gap-4">
          <CabecalhoDeAcesso titulo="Convite inválido">Este convite não existe ou já venceu.</CabecalhoDeAcesso>
          <AvisoDeAcesso tom="perigo" titulo="Não foi possível usar o convite">
            Peça outro ao dono da fazenda ou à sua consultora.
          </AvisoDeAcesso>
          <Link to={CAMINHOS_DE_EXEMPLO_DO_ACESSO.convite} className={LINK}>
            Digitar outro código
          </Link>
        </div>
      ) : null}
    </MolduraDeAcesso>
  );
}
