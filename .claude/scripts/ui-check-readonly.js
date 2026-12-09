// Init script for the ui-check agent's own Playwright MCP server (--init-script).
// It runs on every page before the app's code, so the agent can click around without
// changing data: any API request other than GET, HEAD or OPTIONS is refused in the browser.
(() => {
  const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);
  const refuse = (method) => new TypeError(`ui-check is read-only: ${method} requests are blocked`);
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const method = String(init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    return SAFE.has(method) ? realFetch(input, init) : Promise.reject(refuse(method));
  };
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, ...rest) {
    if (!SAFE.has(String(method).toUpperCase())) throw refuse(method);
    return open.call(this, method, ...rest);
  };
  navigator.sendBeacon = () => false;
})();
