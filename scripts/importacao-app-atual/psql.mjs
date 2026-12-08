import { spawnSync } from 'node:child_process';

const argumentosDoPsql = ({ host, porta, usuario, banco }) => [
  '-h',
  host,
  '-p',
  porta,
  '-U',
  usuario,
  '-d',
  banco,
  '-X',
  '-q',
  '-t',
  '-A',
  '-v',
  'ON_ERROR_STOP=1',
  '-v',
  'VERBOSITY=terse',
  '-1',
  '-f',
  '-',
];

const ambienteDoPsql = (conexao) => ({
  ...Object.fromEntries(Object.entries(process.env).filter(([nome]) => !nome.startsWith('PG'))),
  PGPASSWORD: conexao.senha,
  ...(conexao.ssl ? { PGSSLMODE: 'require' } : {}),
});

const comandoDoPsql = (conexao, executar) =>
  executar('psql', ['--version'], { stdio: 'ignore' }).status === 0
    ? ['psql', argumentosDoPsql(conexao)]
    : [
        'docker',
        [
          'run',
          '--rm',
          '-i',
          '--network',
          'host',
          '-e',
          'PGPASSWORD',
          '-e',
          'PGSSLMODE',
          'postgres:17',
          'psql',
          ...argumentosDoPsql(conexao),
        ],
      ];

export function criarExecutorDeSql(conexao, executar = spawnSync) {
  const [programa, argumentos] = comandoDoPsql(conexao, executar);
  return (sql) => {
    const resultado = executar(programa, argumentos, {
      input: sql,
      env: ambienteDoPsql(conexao),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return {
      ok: resultado.status === 0,
      saida: String(resultado.stdout ?? '').trim(),
      erro: String(resultado.stderr ?? '').trim(),
    };
  };
}
