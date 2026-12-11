// Router aplcargo.asia
// - / dan /<layanan>/ = situs publik (halaman statis dari site/build.mjs)
// - www.aplcargo.asia dialihkan ke aplcargo.asia
// - /konsolidasi/<halaman> yang bukan file -> index.html aplikasi (SPA)
// - alamat lama tanpa /konsolidasi (mis. /masuk) -> dialihkan ke /konsolidasi/...
const BASE = '/konsolidasi';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // www.aplcargo.asia -> aplcargo.asia
    if (url.hostname === 'www.aplcargo.asia') { url.hostname = 'aplcargo.asia'; return Response.redirect(url.toString(), 301); }
    const path = url.pathname;
    const isFile = /\.[a-z0-9]+$/i.test(path);

    if (path === BASE) return Response.redirect(url.origin + BASE + '/' + url.search, 301);
    if (path.startsWith(BASE + '/')) {
      if (isFile) return env.ASSETS.fetch(request);
      return env.ASSETS.fetch(new Request(new URL(BASE + '/', url), request));
    }
    // situs publik: halaman dan filenya
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404 || isFile) return res;
    // alamat lama tanpa /konsolidasi
    return Response.redirect(url.origin + BASE + path + url.search, 302);
  },
};
