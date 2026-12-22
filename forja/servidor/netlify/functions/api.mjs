import { getStore } from '@netlify/blobs';
import { atender } from '../../nucleo.mjs';
export default req => atender(req, getStore({ name: 'avisos', consistency: 'strong' }));
export const config = {
  path: ['/api/chave', '/api/ligar', '/api/desligar', '/api/sala', '/api/par'],
  rateLimit: { windowLimit: 240, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
