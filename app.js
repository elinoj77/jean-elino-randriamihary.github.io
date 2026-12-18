
(() => {
  const root = document.documentElement;
  const themeButton = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  const year = document.getElementById("year");

  if (year) year.textContent = new Date().getFullYear();

  // ==========================================
  // GESTION DU THÈME CLAIR / SOMBRE
  // ==========================================

  const savedTheme = localStorage.getItem("academic-theme");
  root.dataset.theme = savedTheme === "dark" ? "dark" : "light";

  function updateThemeIcon() {
    if (themeIcon) {
      themeIcon.textContent =
        root.dataset.theme === "dark" ? "☀" : "☾";
    }
  }

  updateThemeIcon();

  themeButton?.addEventListener("click", () => {
    root.dataset.theme =
      root.dataset.theme === "dark" ? "light" : "dark";

    localStorage.setItem("academic-theme", root.dataset.theme);
    updateThemeIcon();
  });

  // ==========================================
  // MENU DE NAVIGATION
  // ==========================================

  menuToggle?.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });

  mainNav?.querySelectorAll("a").forEach(a => {
    a.addEventListener("click", () => {
      mainNav.classList.remove("open");
    });
  });

  // ==========================================
  // CONFIGURATION SUPABASE
  // ==========================================

  const grid = document.getElementById("documentGrid");

  if (
    !grid ||
    !window.supabase ||
    !window.SUPABASE_PUBLISHABLE_KEY ||
    window.SUPABASE_PUBLISHABLE_KEY.startsWith("REMPLACER_")
  ) return;

  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_PUBLISHABLE_KEY
  );

  const search = document.getElementById("searchInput");
  const category = document.getElementById("categoryFilter");
  const type = document.getElementById("typeFilter");
  const resultCount = document.getElementById("resultCount");

  let documents = [];

  // ==========================================
  // OUTILS
  // ==========================================

  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const formatSize = bytes => {
    if (!bytes) return "";

    const units = ["o", "Ko", "Mo", "Go"];
    let n = bytes;
    let i = 0;

    while (n >= 1024 && i < units.length - 1) {
      n /= 1024;
      i++;
    }

    return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
  };

  // ==========================================
  // AFFICHAGE DES DOCUMENTS
  // ==========================================

  function render() {
    const q = (search?.value || "").toLowerCase().trim();
    const cat = category?.value || "";
    const ext = (type?.value || "").toUpperCase();

    const shown = documents.filter(d => {
      const text =
        `${d.title} ${d.description || ""} ${d.category || ""}`
          .toLowerCase();

      const fileType = (
        d.file_type ||
        d.file_name?.split(".").pop() ||
        ""
      ).toUpperCase();

      return (
        (!q || text.includes(q)) &&
        (!cat || d.category === cat) &&
        (!ext || fileType === ext)
      );
    });

    if (resultCount) {
      resultCount.textContent = `${shown.length} publication(s)`;
    }

    if (!shown.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">⌕</span>
          <h3>Aucun document trouvé</h3>
          <p>Essayez un autre mot-clé ou modifiez les filtres.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = shown.map(d => {
      const extn = (
        d.file_type ||
        d.file_name?.split(".").pop() ||
        "FICHIER"
      ).toUpperCase();

      const previewUrl = d.preview_url || "";
      const downloadUrl = d.download_url || "";

      return `
        <article class="doc-card">

          <div class="doc-top">
            <span class="file-badge">${esc(extn)}</span>
            <span class="doc-category">
              ${esc(d.category || "Publication")}
            </span>
          </div>

          <h3>${esc(d.title)}</h3>

          <p>
            ${esc(
              d.description ||
              "Document académique disponible en consultation et téléchargement."
            )}
          </p>

          <div class="doc-footer">

            <span>${formatSize(d.file_size)}</span>

            <div class="doc-actions">

              ${
                previewUrl
                  ? `
                    <a
                      class="view-link"
                      href="${esc(previewUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Ouvrir ${esc(d.title)}"
                    >
                      <span aria-hidden="true">👁</span>
                      Ouvrir
                    </a>
                  `
                  : `
                    <span class="view-link disabled">
                      Aperçu indisponible
                    </span>
                  `
              }

              ${
                downloadUrl
                  ? `
                    <a
                      class="download-link"
                      href="${esc(downloadUrl)}"
                      aria-label="Télécharger ${esc(d.title)}"
                    >
                      <span aria-hidden="true">↓</span>
                      Télécharger
                    </a>
                  `
                  : `
                    <span class="download-link disabled">
                      Indisponible
                    </span>
                  `
              }

            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  // ==========================================
  // RECHERCHE ET FILTRES
  // ==========================================

  [search, category, type].forEach(el => {
    el?.addEventListener("input", render);
  });

  // ==========================================
  // CHARGEMENT DES DOCUMENTS SUPABASE
  // ==========================================

  async function loadDocuments() {
    grid.innerHTML = `
      <div class="empty-state">
        <p>Chargement des publications...</p>
      </div>
    `;

    const { data, error } = await client
      .from("documents")
      .select(`
        id,
        title,
        description,
        category,
        file_name,
        file_path,
        file_type,
        file_size,
        created_at
      `)
      .eq("published", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur Supabase :", error);

      grid.innerHTML = `
        <div class="empty-state">
          <h3>Bibliothèque momentanément indisponible</h3>
          <p>
            La connexion à la base de données ou ses autorisations
            doivent encore être vérifiées.
          </p>
        </div>
      `;
      return;
    }

    const rawDocuments = data || [];

    // ========================================
    // CATÉGORIES
    // ========================================

    if (category) {
      const categories = [
        ...new Set(
          rawDocuments.map(d => d.category).filter(Boolean)
        )
      ].sort();

      category.innerHTML = `
        <option value="">Toutes les catégories</option>
        ${categories.map(c => `
          <option value="${esc(c)}">${esc(c)}</option>
        `).join("")}
      `;
    }

    // ========================================
    // URL SIGNÉES : APERÇU ET TÉLÉCHARGEMENT
    // ========================================

    const signedDocuments = await Promise.all(
      rawDocuments.map(async d => {
        if (!d.file_path) {
          return {
            ...d,
            preview_url: "",
            download_url: ""
          };
        }

        try {
          const bucket = client.storage.from(
            window.SUPABASE_BUCKET
          );

          // URL pour consulter le document
          const { data: previewData, error: previewError } =
            await bucket.createSignedUrl(
              d.file_path,
              3600
            );

          if (previewError) {
            console.error(
              "Erreur URL d'aperçu :",
              d.file_name,
              previewError
            );
          }

          // URL pour télécharger le document
          const { data: downloadData, error: downloadError } =
            await bucket.createSignedUrl(
              d.file_path,
              3600,
              { download: true }
            );

          if (downloadError) {
            console.error(
              "Erreur URL de téléchargement :",
              d.file_name,
              downloadError
            );
          }

          return {
            ...d,
            preview_url: previewData?.signedUrl || "",
            download_url: downloadData?.signedUrl || ""
          };

        } catch (err) {
          console.error(
            "Erreur de traitement du document :",
            d.file_name,
            err
          );

          return {
            ...d,
            preview_url: "",
            download_url: ""
          };
        }
      })
    );

    documents = signedDocuments;

    render();
  }

  loadDocuments();

})();
      
