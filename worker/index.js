// Router aplcargo.asia
// - / = halaman coming soon (dist/index.html dari site/)
// - file yang ada di dist/ disajikan langsung oleh static assets (Worker tidak dipanggil)
// - /konsolidasi/<halaman> yang bukan file -> index.html aplikasi (SPA)
// - alamat lama tanpa /konsolidasi (mis. /masuk) -> dialihkan ke /konsolidasi/...
const BASE = '/konsolidasi';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const isFile = /\.[a-z0-9]+$/i.test(path);

    if (path === BASE) return Response.redirect(url.origin + BASE + '/' + url.search, 301);
    if (path.startsWith(BASE + '/')) {
      if (isFile) return env.ASSETS.fetch(request);
      return env.ASSETS.fetch(new Request(new URL(BASE + '/', url), request));
    }
    if (!isFile) return Response.redirect(url.origin + BASE + (path === '/' ? '/' : path) + url.search, 302);
    return new Response('Tidak ditemukan', { status: 404 });
  },
};
