// Cloudflare의 동일 출처 프록시. 브라우저의 세션 쿠키가 Azure 도메인으로 직접 이동하지 않도록 한다.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const api = path === '/api' || path.startsWith('/api/');
    const oauth = /^\/(oauth2\/authorization|login\/oauth2\/code)\/(google|naver|kakao)$/.test(path);
    if (!api && !oauth) return env.ASSETS.fetch(request);
    if (!env.TEMPO_API_ORIGIN) return new Response('API origin is not configured', {status:503});
    const origin = new URL(env.TEMPO_API_ORIGIN);
    if (origin.protocol !== 'https:' || origin.pathname !== '/' || origin.username || origin.password || origin.search || origin.hash) {
      return new Response('Invalid API origin', {status:503});
    }
    // 경로를 지정한 Azure origin에만 전달하고 요청 헤더로 목적지를 변경하지 못하게 한다.
    const target = new URL(origin.origin);
    target.pathname = path;
    target.search = url.search;
    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('forwarded');
    headers.delete('x-forwarded-host');
    headers.delete('x-forwarded-proto');
    headers.delete('x-forwarded-port');
    let body;
    if (request.method !== 'GET' && request.method !== 'HEAD') body = request.body;
    try {
      const response = await fetch(target.toString(), {method:request.method, headers, body, redirect:'manual'});
      const output = new Response(response.body, response);
      output.headers.set('Cache-Control','no-store');
      const redirect = output.headers.get('Location');
      if (redirect) {
        const location = new URL(redirect, origin.origin);
        if (location.hostname === origin.hostname && (location.protocol === 'http:' || location.protocol === 'https:')) {
          output.headers.set('Location', location.pathname + location.search + location.hash);
        }
      }
      return output;
    } catch {
      return new Response('Authentication server unavailable', {status:502});
    }
  }
};
