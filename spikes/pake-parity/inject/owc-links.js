// Orca Web Client: route the two window.open patterns Pake gets wrong for Orca Web.
//
// 1. Terminal links. xterm opens a link with `w = window.open(); w.opener = null;
//    w.location.href = url`. Pake lets blank popups through as in-app windows,
//    so the site loads inside a second Pake window instead of the default
//    browser. Here a blank window.open() returns a stand-in whose
//    location.href setter sends the address to the system browser
//    (plugin:opener|open_url, the same route Pake uses for external links).
//    Addresses on the Orca origin still open in place.
// 2. blob: URLs (PDF viewer "open", previews). Pake denies them without
//    --new-window, so nothing happens. They are opened as a sized popup, which
//    Pake builds as an in-app window under every setting, as Edge opens a tab.
(() => {
  const pakeOpen = window.open;
  const native = window.__PAKE_NATIVE__;
  if (typeof pakeOpen !== "function" || !native) return;

  const openExternal = (url) =>
    native.core.invoke("plugin:opener|open_url", { url }).catch(() => {});

  const route = (raw) => {
    let url;
    try {
      url = new URL(String(raw), window.location.href);
    } catch (_) {
      return;
    }
    if (url.origin === window.location.origin) {
      window.location.href = url.href;
      return;
    }
    if (/^(https?|mailto|tel):$/.test(url.protocol)) openExternal(url.href);
  };

  function standIn() {
    let closed = false;
    const location = {};
    Object.defineProperty(location, "href", { get: () => "about:blank", set: route });
    location.assign = route;
    location.replace = route;
    return {
      opener: null,
      location,
      document: { write() {}, close() {} },
      focus() {},
      blur() {},
      close() {
        closed = true;
      },
      get closed() {
        return closed;
      },
    };
  }

  // Native window.open from a same-origin frame: event.js only replaces the top
  // window's copy, and Pake's own override drops blob: URLs.
  let nativeOpen = null;
  const getNativeOpen = () => {
    if (nativeOpen) return nativeOpen;
    const frame = document.createElement("iframe");
    frame.style.display = "none";
    document.documentElement.appendChild(frame);
    nativeOpen = frame.contentWindow.open;
    return nativeOpen;
  };

  window.open = function (url, name, specs) {
    const blank = url === undefined || url === null || String(url).trim() === "" || /^about:blank$/i.test(String(url).trim());
    if (blank && !specs) return standIn();
    if (typeof url === "string" && url.startsWith("blob:")) {
      return getNativeOpen().call(window, url, name || "_blank", "popup,width=1100,height=850");
    }
    return pakeOpen.call(window, url, name, specs);
  };
  window.__owcLinks = true;
})();


