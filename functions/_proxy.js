const DEFAULT_ORIGIN = 'https://stiknex-api.onrender.com';

export async function proxyToOrigin(context) {
  const origin = (context.env?.API_ORIGIN || DEFAULT_ORIGIN).replace(/\/$/, '');
  const reqUrl = new URL(context.request.url);
  const targetUrl = `${origin}${reqUrl.pathname}${reqUrl.search}`;

  const headers = new Headers(context.request.headers);
  headers.delete('host');
  headers.set('x-forwarded-host', reqUrl.host);
  headers.set('x-forwarded-proto', reqUrl.protocol.replace(':', ''));

  const init = {
    method: context.request.method,
    headers,
    redirect: 'manual',
  };
  if (!['GET', 'HEAD'].includes(context.request.method)) {
    init.body = context.request.body;
  }

  const upstream = await fetch(targetUrl, init);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: upstream.headers,
  });
}
