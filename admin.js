(() => {
  const root = document.documentElement;
  const themeButton = document.getElementById("themeToggle");
  root.dataset.theme = localStorage.getItem("academic-theme") === "dark" ? "dark" : "light";
  function icon(){ themeButton.textContent = root.dataset.theme === "dark" ? "☀" : "☾"; }
  icon();
  themeButton.addEventListener("click", () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; localStorage.setItem("academic-theme", root.dataset.theme); icon(); });

  const msg = document.getElementById("adminMessage");
  const loginView = document.getElementById("loginView");
  const dashboard = document.getElementById("dashboardView");
  if (!window.supabase || !window.SUPABASE_PUBLISHABLE_KEY || window.SUPABASE_PUBLISHABLE_KEY.startsWith("REMPLACER_")) {
    msg.textContent = "Configuration Supabase incomplète : renseignez la clé publiable dans config.js.";
    return;
  }
  const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
  let currentUser = null;
  async function showSession(session) {
    if (!session) { currentUser = null; loginView.classList.remove("hidden"); dashboard.classList.add("hidden"); return; }
    currentUser = session.user;
    const { data, error } = await client.from("site_admins").select("user_id").eq("user_id", currentUser.id).maybeSingle();
    if (error || !data) {
      await client.auth.signOut();
      msg.textContent = "Ce compte n'est pas encore autorisé comme administrateur. Faites configurer son accès dans Supabase.";
      loginView.classList.remove("hidden"); dashboard.classList.add("hidden"); return;
    }
    loginView.classList.add("hidden"); dashboard.classList.remove("hidden");
    document.getElementById("userLabel").textContent = `Connecté : ${currentUser.email}`;
  }
  client.auth.getSession().then(({data}) => showSession(data.session));
  client.auth.onAuthStateChange((_event, session) => { if (!session) showSession(null); });
  document.getElementById("loginForm").addEventListener("submit", async e => {
    e.preventDefault(); msg.textContent = "Connexion…";
    const {error} = await client.auth.signInWithPassword({email:document.getElementById("email").value,password:document.getElementById("password").value});
    msg.textContent = error ? `Connexion impossible : ${error.message}` : "Vérification des droits…";
    if (!error) { const {data} = await client.auth.getSession(); await showSession(data.session); }
  });
  document.getElementById("logoutButton").addEventListener("click", async () => { await client.auth.signOut(); msg.textContent = "Vous êtes déconnecté."; });
  document.getElementById("uploadForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!currentUser) return;
    const file = document.getElementById("docFile").files[0];
    if (!file) return;
    const allowed = /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt|csv|zip)$/i;
    if (!allowed.test(file.name)) { msg.textContent = "Format de fichier non autorisé."; return; }
    const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${currentUser.id}/${crypto.randomUUID()}-${safeName}`;
    msg.textContent = "Téléversement en cours…";
    const {error: uploadError} = await client.storage.from(window.SUPABASE_BUCKET).upload(path,file,{upsert:false,contentType:file.type || "application/octet-stream"});
    if (uploadError) { msg.textContent = `Échec du téléversement : ${uploadError.message}`; return; }
    const ext = file.name.split(".").pop().toUpperCase();
    const {error: insertError} = await client.from("documents").insert({
      title:document.getElementById("docTitle").value.trim(),
      description:document.getElementById("docDescription").value.trim(),
      category:document.getElementById("docCategory").value.trim() || "Publication",
      file_name:file.name,file_path:path,file_type:ext,file_size:file.size,
      published:document.getElementById("publishNow").checked
    });
    if (insertError) {
      await client.storage.from(window.SUPABASE_BUCKET).remove([path]);
      msg.textContent = `Fichier envoyé, mais fiche non créée : ${insertError.message}`;
      return;
    }
    e.target.reset(); msg.textContent = "Document ajouté. Vérifiez son affichage sur le site public.";
  });
})();