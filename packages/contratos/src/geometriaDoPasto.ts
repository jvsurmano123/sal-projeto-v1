import { z } from 'zod';

const coordenada = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const anel = z.array(coordenada).min(4);
const poligono = z.array(anel).min(1);

export const esquemaDaGeometriaDoPasto = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Polygon'), coordinates: poligono }),
  z.strictObject({ type: z.literal('MultiPolygon'), coordinates: z.array(poligono).min(1) }),
]);

export type GeometriaDoPasto = z.infer<typeof esquemaDaGeometriaDoPasto>;

export const esquemaDeGuardarGeometriaDoPasto = z.strictObject({
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  geometria: esquemaDaGeometriaDoPasto,
});

export type GuardarGeometriaDoPasto = z.infer<typeof esquemaDeGuardarGeometriaDoPasto>;
