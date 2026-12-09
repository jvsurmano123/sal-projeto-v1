SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'central_atualiza_alertas_da_fazenda';
SELECT cron.schedule(
  'central_atualiza_alertas_da_fazenda',
  '0 * * * *',
  'SELECT central.enfileirar_recalculo_das_fazendas()'
);
