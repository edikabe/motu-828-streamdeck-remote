import { defaultServer, parseServer, serverBase, type Server } from '../src/server.ts';

// Keep edits out of ordinary layout updates: only Apply may change the target.
export function serverPanel(apply: (server: Server) => void) {
  const controls = document.querySelector<HTMLFieldSetElement>('#server-controls')!;
  const active = document.getElementById('server-active')!;
  const url = document.querySelector<HTMLInputElement>('#server-url')!;
  const port = document.querySelector<HTMLInputElement>('#server-port')!;
  const info = document.getElementById('server-info')!;
  const submit = document.querySelector<HTMLButtonElement>('#server-apply')!;
  let current: string | null | undefined;

  function fill(server: Server) {
    url.value = server.url;
    port.value = String(server.port);
  }
  function validate() {
    const number = /^\d{1,5}$/.test(port.value) ? Number(port.value) : NaN;
    const next = parseServer({ url: url.value, port: number });
    submit.disabled = !next || current === serverBase(next);
    info.classList.toggle('error', !next || current === null);
    if (!next) {
      info.textContent = !(number >= 1 && number <= 65535) ? 'Port attendu : de 1 à 65535.'
        : 'URL invalide. Utilise un hôte ou une URL ws(s) ou http(s), sans identifiants ni paramètres.';
    } else if (current === null) {
      info.textContent = 'Adresse enregistrée invalide. Applique une adresse valide pour te reconnecter.';
    } else {
      const local = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(next.url).hostname);
      info.textContent = local ? 'Connexion commune à tous les Stream Deck.'
        : 'Tous les Stream Deck utiliseront ce serveur. Réseau de confiance uniquement : l’API ne demande pas de mot de passe.';
    }
    return next;
  }
  url.oninput = port.oninput = validate;
  // Pasting a complete address also fills the separate port field.
  url.onchange = () => {
    const next = validate();
    if (next) fill(next);
  };
  document.getElementById('server-default')!.onclick = () => {
    fill(defaultServer);
    validate();
  };
  submit.onclick = () => {
    const next = validate();
    if (!next || controls.disabled || submit.disabled) return;
    apply(next);
  };
  return {
    receive(server: Server | null, supported: boolean) {
      controls.disabled = !supported;
      const base = server && serverBase(server);
      if (base === current) return; // A volume or online update must not erase a draft.
      current = base;
      active.textContent = base ?? 'À configurer';
      active.title = active.textContent;
      fill(server ?? defaultServer);
      validate();
    },
    disable() { controls.disabled = true; },
  };
}
