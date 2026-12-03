type Limiter = { limit(input: { key: string }): Promise<{ success: boolean }> };
type Env = { SUBMISSIONS: Limiter; INTAKE_READS: Limiter };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    const ip = request.headers.get('X-Client-IP');
    if (request.method !== 'POST' || !ip || !/^[0-9a-f:.]{3,45}$/i.test(ip)) {
      return new Response(null, { status: 400 });
    }

    const limiter = path === '/applications' ? env.SUBMISSIONS : env.INTAKE_READS;
    const { success } = await limiter.limit({ key: ip });
    return new Response(null, { status: success ? 204 : 429 });
  }
};
