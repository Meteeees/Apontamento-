import { getStore } from '@netlify/blobs';
import { tocar } from '../../nucleo.mjs';
export default async () => { await tocar(getStore({ name: 'avisos', consistency: 'strong' })); };
export const config = { schedule: '*/5 * * * *' };
