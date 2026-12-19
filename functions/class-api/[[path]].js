import { proxyToOrigin } from '../_proxy.js';
export const onRequest = (context) => proxyToOrigin(context);
