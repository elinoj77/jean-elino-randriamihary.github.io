
(() => {
  "use strict";

  // ==========================================
  // 1. GESTION DU THÈME
  // ==========================================

  const root = document.documentElement;
  const themeButton = document.getElementById("themeToggle");

  root.dataset.theme =
    localStorage.getItem("academic-theme") === "dark"
      ? "dark"
      : "light";

  function updateThemeIcon() {
    if (!themeButton) return;

    themeButton.textContent =
      root.dataset.theme === "dark" ? "☀" : "☾";
  }

  updateThemeIcon();

  if (themeButton) {
    themeButton.addEventListener("click", () => {
      root.dataset.theme =
        root.dataset.theme === "dark" ? "light" : "dark";

      localStorage.setItem("academic-theme", root.dataset.theme);
      updateThemeIcon();
    });
  }

  // ==========================================
  // 2. ÉLÉMENTS DE L'INTERFACE
  // ==========================================

  const msg = document.getElementById("adminMessage");
  const loginView = document.getElementById("loginView");
  const dashboard = document.getElementById("dashboardView");

  function showMessage(message) {
    if (msg) msg.textContent = message;
  }

  // ==========================================
  // 3. CONFIGURATION SUPABASE
  // ==========================================

  if (
    !window.supabase ||
    !window.SUPABASE_URL ||
    !window.SUPABASE_PUBLISHABLE_KEY ||
    !window.SUPABASE_BUCKET ||
    window.SUPABASE_PUBLISHABLE_KEY.startsWith("REMPLACER_")
  ) {
    showMessage(
      "Configuration Supabase incomplète. Vérifiez config.js."
    );
    return;
  }

  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_PUBLISHABLE_KEY
  );

  let currentUser = null;

  // ==========================================
  // 4. VÉRIFICATION DE LA SESSION ADMIN
  // ==========================================

  async function showSession(session) {
    if (!session) {
      currentUser = null;

      loginView.classList.remove("hidden");
      dashboard.classList.add("hidden");

      return;
    }

    currentUser = session.user;

    const { data, error } = await client
      .from("site_admins")
      .select("user_id")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    if (error || !data) {
      currentUser = null;

      await client.auth.signOut();

      showMessage(
        "Ce compte n'est pas autorisé comme administrateur. " +
        "Vérifiez ses droits dans Supabase."
      );

      loginView.classList.remove("hidden");
      dashboard.classList.add("hidden");

      return;
    }

    loginView.classList.add("hidden");
    dashboard.classList.remove("hidden");

    document.getElementById("userLabel").textContent =
      `Connecté : ${currentUser.email}`;
  }

  // Récupération de la session existante
  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      showMessage("Impossible de récupérer la session.");
      return;
    }

    showSession(data.session);
  });

  // Surveillance des changements de session
  client.auth.onAuthStateChange((_event, session) => {
    if (!session) {
      showSession(null);
    }
  });

  // ==========================================
  // 5. CONNEXION ADMINISTRATEUR
  // ==========================================

  document
    .getElementById("loginForm")
    .addEventListener("submit", async (e) => {

      e.preventDefault();

      showMessage("Connexion en cours…");

      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;

      const { error } = await client.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        showMessage(
          `Connexion impossible : ${error.message}`
        );
        return;
      }

      showMessage("Vérification des droits administrateur…");

      const { data } = await client.auth.getSession();

      await showSession(data.session);
    });

  // ==========================================
  // 6. DÉCONNEXION
  // ==========================================

  document
    .getElementById("logoutButton")
    .addEventListener("click", async () => {

      const { error } = await client.auth.signOut();

      if (error) {
        showMessage(`Erreur de déconnexion : ${error.message}`);
        return;
      }

      currentUser = null;

      showMessage("Vous êtes déconnecté.");
    });

  // ==========================================
  // 7. TÉLÉVERSEMENT DES DOCUMENTS
  // ==========================================

  document
    .getElementById("uploadForm")
    .addEventListener("submit", async (e) => {

      e.preventDefault();

      if (!currentUser) {
        showMessage("Veuillez vous connecter comme administrateur.");
        return;
      }

      const file = document.getElementById("docFile").files[0];

      if (!file) {
        showMessage("Veuillez sélectionner un fichier.");
        return;
      }

      const title =
        document.getElementById("docTitle").value.trim();

      const description =
        document.getElementById("docDescription").value.trim();

      const category =
        document.getElementById("docCategory").value.trim() ||
        "Publication";

      if (!title) {
        showMessage("Veuillez renseigner le titre du document.");
        return;
      }

      // Formats autorisés
      const allowed =
        /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt|csv|zip)$/i;

      if (!allowed.test(file.name)) {
        showMessage("Format de fichier non autorisé.");
        return;
      }

      // Nom de fichier sécurisé
      const safeName = file.name
        .normalize("NFKD")
        .replace(/[^a-zA-Z0-9._-]/g, "_");

      const path =
        `${currentUser.id}/${crypto.randomUUID()}-${safeName}`;

      showMessage("Téléversement du fichier en cours…");

      // ========================================
      // 8. ENVOI VERS SUPABASE STORAGE
      // ========================================

      const { error: uploadError } = await client
        .storage
        .from(window.SUPABASE_BUCKET)
        .upload(path, file, {
          upsert: false,
          contentType: file.type || "application/octet-stream"
        });

      if (uploadError) {
        showMessage(
          `Échec du téléversement : ${uploadError.message}`
        );
        return;
      }

      // ========================================
      // 9. INSERTION DANS LA TABLE DOCUMENTS
      // ========================================

      const ext = file.name.split(".").pop().toUpperCase();

      const { error: insertError } = await client
        .from("documents")
        .insert({

          title: title,
          description: description,
          category: category,

          file_name: file.name,
          file_path: path,
          file_type: ext,
          file_size: file.size,

          // CORRECTION RLS :
          // Identifiant de l'administrateur connecté
          created_by: currentUser.id,

          published: document
            .getElementById("publishNow")
            .checked

        });

      // ========================================
      // 10. GESTION DES ERREURS
      // ========================================

      if (insertError) {

        // Suppression du fichier si la fiche échoue
        const { error: removeError } = await client
          .storage
          .from(window.SUPABASE_BUCKET)
          .remove([path]);

        showMessage(
          `Fichier envoyé, mais fiche non créée : ${insertError.message}` +
          (removeError
            ? ` | Nettoyage Storage impossible : ${removeError.message}`
            : "")
        );

        return;
      }

      // ========================================
      // 11. CONFIRMATION
      // ========================================

      e.target.reset();

      showMessage(
        "Document ajouté avec succès ! Vérifiez son affichage sur le site public."
      );

    });

})();
