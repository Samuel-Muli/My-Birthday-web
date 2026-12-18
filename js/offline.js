(() => {
  const install = document.getElementById("install");
  const help = document.getElementById("installHelp");
  const status = document.getElementById("offlineState");
  const save = document.getElementById("saveMedia");
  let prompt;
  function installed() {
    install.hidden = true;
    help.textContent = "The app is installed.";
  }
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    prompt = event;
    install.hidden = false;
  });
  window.addEventListener("appinstalled", installed);
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) installed();
  install.onclick = async () => {
    install.hidden = true;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch { help.textContent = "Use the browser’s menu to install this app."; }
    prompt = null;
  };
  if (window.Capacitor?.isNativePlatform?.()) {
    help.hidden = true;
    status.textContent = "The Android package includes the app and its media.";
    return;
  }
  if (!("serviceWorker" in navigator) || !isSecureContext || location.protocol === "file:") return;
  status.textContent = "Preparing offline access…";
  navigator.serviceWorker.register("./sw.js", { updateViaCache:"none" }).then(async registration => {
    const delayed = setTimeout(() => {
      status.textContent = "Still preparing offline access. Check the connection and reload if needed.";
    }, 20000);
    const ready = await navigator.serviceWorker.ready;
    clearTimeout(delayed);
    function update() {
      help.textContent = "Update ready. Close all birthday windows and reopen to update. Save media again after updating.";
    }
    if (registration.waiting) update();
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && registration.active) update();
      });
    });
    function request(action) {
      const channel = new MessageChannel();
      save.disabled = true;
      const retry = () => request("save");
      channel.port1.onmessage = ({data}) => {
        if ("progress" in data) {
          status.textContent = "Saving file " + (data.progress + 1) + " of " + data.total + "… Keep this window open.";
          return;
        }
        channel.port1.close();
        save.disabled = false;
        save.hidden = data.total === 0;
        const complete = data.total > 0 && data.count === data.total;
        status.textContent = data.error || (complete ? "App and media saved on this device."
          : "App ready offline. Save the album and soundtrack with the film before disconnecting (about 87 MB with the included files).");
        save.textContent = complete ? "Remove saved media" : "Save photos, music & video";
        save.onclick = complete ? () => request("remove") : retry;
      };
      ready.active.postMessage(action, [channel.port2]);
    }
    request("status");
  }).catch(() => {
    status.textContent = "Offline storage unavailable. Check browser permissions and reopen while connected.";
  });
})();
