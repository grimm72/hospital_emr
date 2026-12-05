// Small wrapper around fetch for calling the server.
const api = {
  async request(method, url, body) {
    const options = { method, headers: {}, credentials: 'same-origin' };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const res = await fetch(url, options);
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty response */ }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  },
  get(url) { return this.request('GET', url); },
  post(url, body) { return this.request('POST', url, body ?? {}); },
  put(url, body) { return this.request('PUT', url, body ?? {}); },
  patch(url, body) { return this.request('PATCH', url, body ?? {}); },
  del(url) { return this.request('DELETE', url); }
};
