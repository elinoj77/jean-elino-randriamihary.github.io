(() => {
  "use strict";

  // ==========================================
  // INITIALISATION
  // ==========================================

  const root = document.documentElement;

  const themeButton = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");

  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");

  const year = document.getElementById("year");

  const grid = document.getElementById("documentGrid");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // ==========================================
  // GESTION DU THÈME CLAIR / SOMBRE
  // ==========================================

  const THEME_KEY = "academic-theme";

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch (error) {
      console.warn("Stockage du thème indisponible :", error);
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
      console.warn("Impossible de sauvegarder le thème :", error);
    }
  }

  const savedTheme = getSavedTheme();

  root.dataset.theme =
    savedTheme === "dark" ? "dark" : "light";

  function updateThemeIcon() {
    if (!themeIcon) return;

    const darkMode = root.dataset.theme === "dark";

    themeIcon.textContent = darkMode ? "☀" : "☾";

    if (themeButton) {
      themeButton.setAttribute(
        "aria-label",
        darkMode
          ? "Activer le thème clair"
          : "Activer le thème sombre"
      );

      themeButton.setAttribute(
        "aria-pressed",
        String(darkMode)
      );
    }
  }

  updateThemeIcon();

  themeButton?.addEventListener("click", () => {
    root.dataset.theme =
      root.dataset.theme === "dark" ? "light" : "dark";

    saveTheme(root.dataset.theme);

    updateThemeIcon();
  });

  // ==========================================
  // MENU DE NAVIGATION
  // ==========================================

  function closeMenu() {
    if (!mainNav || !menuToggle) return;

    mainNav.classList.remove("open");

    menuToggle.setAttribute("aria-expanded", "false");
  }

  menuToggle?.addEventListener("click", () => {
    if (!mainNav) return;

    const isOpen = mainNav.classList.toggle("open");

    menuToggle.setAttribute(
      "aria-expanded",
      String(isOpen)
    );
  });

  mainNav?.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  // ==========================================
  // OUTILS DE SÉCURITÉ ET DE FORMATAGE
  // ==========================================

  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));

  function safeUrl(value) {
    if (!value) return "";

    try {
      const url = new URL(value);

      if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
      ) {
        return "";
      }

      return url.href;

    } catch {
      return "";
    }
  }

  function formatSize(bytes) {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size <= 0) {
      return "";
    }

    const units = ["o", "Ko", "Mo", "Go", "To"];

    let value = size;
    let index = 0;

    while (
      value >= 1024 &&
      index < units.length - 1
    ) {
      value /= 1024;
      index++;
    }

    return `${value.toFixed(index ? 1 : 0)} ${units[index]}`;
  }

  function getFileType(document) {
    const rawType = String(
      document.file_type ||
      document.file_name?.split(".").pop() ||
      ""
    ).trim().toUpperCase();

    if (!rawType) return "FICHIER";

    if (rawType.includes("/")) {
      const mimeTypes = {
        "APPLICATION/PDF": "PDF",
        "APPLICATION/MSWORD": "DOC",
        "APPLICATION/VND.OPENXMLFORMATS-OFFICEDOCUMENT.WORDPROCESSINGML.DOCUMENT": "DOCX",
        "APPLICATION/VND.MS-POWERPOINT": "PPT",
        "APPLICATION/VND.OPENXMLFORMATS-OFFICEDOCUMENT.PRESENTATIONML.PRESENTATION": "PPTX",
        "APPLICATION/VND.MS-EXCEL": "XLS",
        "APPLICATION/VND.OPENXMLFORMATS-OFFICEDOCUMENT.SPREADSHEETML.SHEET": "XLSX",
        "TEXT/PLAIN": "TXT",
        "TEXT/CSV": "CSV"
      };

      return mimeTypes[rawType] || rawType.split("/").pop();
    }

    return rawType.replace(/^\./, "");
  }

  // ==========================================
  // CONFIGURATION SUPABASE
  // ==========================================

  if (!grid) {
    return;
  }

  const search = document.getElementById("searchInput");
  const category = document.getElementById("categoryFilter");
  const type = document.getElementById("typeFilter");

  const resultCount = document.getElementById("resultCount");

  let documents = [];

  function showMessage(title, message) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>${esc(title)}</h3>
        <p>${esc(message)}</p>
      </div>
    `;

    if (resultCount) {
      resultCount.textContent = "0 publication";
    }
  }

  const supabaseConfig = {
    url: window.SUPABASE_URL,
    key: window.SUPABASE_PUBLISHABLE_KEY,
    bucket: window.SUPABASE_BUCKET
  };

  if (
    !window.supabase ||
    typeof window.supabase.createClient !== "function"
  ) {
    showMessage(
      "Service indisponible",
      "La bibliothèque ne peut pas initialiser Supabase. Vérifiez le chargement de la bibliothèque JavaScript."
    );

    return;
  }

  if (
    !supabaseConfig.url ||
    !supabaseConfig.key ||
    !supabaseConfig.bucket ||
    supabaseConfig.key.startsWith("REMPLACER_") ||
    supabaseConfig.url.startsWith("REMPLACER_") ||
    supabaseConfig.bucket.startsWith("REMPLACER_")
  ) {
    showMessage(
      "Configuration incomplète",
      "Les paramètres de connexion à la bibliothèque académique doivent être vérifiés."
    );

    console.error("Configuration Supabase incomplète.");

    return;
  }

  let client;

  try {
    client = window.supabase.createClient(
      supabaseConfig.url,
      supabaseConfig.key
    );

  } catch (error) {
    console.error("Initialisation Supabase :", error);

    showMessage(
      "Erreur de connexion",
      "Impossible d'initialiser la connexion à la bibliothèque."
    );

    return;
  }

  // ==========================================
  // AFFICHAGE DES PUBLICATIONS
  // ==========================================

  function render() {
    const query = (
      search?.value || ""
    ).toLowerCase().trim();

    const selectedCategory = category?.value || "";

    const selectedType = (
      type?.value || ""
    ).toUpperCase().replace(/^\./, "");

    const shown = documents.filter(document => {
      const searchableText = [
        document.title,
        document.description,
        document.category,
        document.file_name
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const fileType = getFileType(document);

      return (
        (!query || searchableText.includes(query)) &&
        (
          !selectedCategory ||
          document.category === selectedCategory
        ) &&
        (
          !selectedType ||
          fileType === selectedType
        )
      );
    });

    if (resultCount) {
      resultCount.textContent =
        `${shown.length} publication(s)`;
    }

    if (!shown.length) {
      showMessage(
        "Aucun document trouvé",
        "Essayez un autre mot-clé ou modifiez les filtres."
      );

      return;
    }

    grid.innerHTML = shown.map(document => {
      const extension = getFileType(document);

      const previewUrl = safeUrl(document.preview_url);

      const downloadUrl = safeUrl(document.download_url);

      const title = esc(document.title || "Document sans titre");

      const description = esc(
        document.description ||
        "Document académique disponible en consultation et téléchargement."
      );

      const documentCategory = esc(
        document.category || "Publication"
      );

      const size = formatSize(document.file_size);

      return `
        <article class="doc-card">

          <div class="doc-top">

            <span class="file-badge">
              ${esc(extension)}
            </span>

            <span class="doc-category">
              ${documentCategory}
            </span>

          </div>

          <h3>${title}</h3>

          <p>${description}</p>

          <div class="doc-footer">

            <span>${esc(size)}</span>

            <div class="doc-actions">

              ${
                previewUrl
                  ? `
                    <a
                      class="view-link"
                      href="${esc(previewUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Ouvrir ${title}"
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
                      aria-label="Télécharger ${title}"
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

  search?.addEventListener("input", render);

  category?.addEventListener("change", render);

  type?.addEventListener("change", render);

  // ==========================================
  // CATÉGORIES DYNAMIQUES
  // ==========================================

  function updateCategories(data) {
    if (!category) return;

    const previousValue = category.value;

    const categories = [
      ...new Set(
        data
          .map(document => document.category)
          .filter(Boolean)
      )
    ].sort((a, b) =>
      String(a).localeCompare(String(b), "fr")
    );

    category.innerHTML = `
      <option value="">Toutes les catégories</option>

      ${categories.map(value => `
        <option value="${esc(value)}">
          ${esc(value)}
        </option>
      `).join("")}
    `;

    if (categories.includes(previousValue)) {
      category.value = previousValue;
    }
  }

  // ==========================================
  // GÉNÉRATION DES URL SIGNÉES
  // ==========================================

  async function createDocumentUrls(document) {
    if (!document.file_path) {
      return {
        ...document,
        preview_url: "",
        download_url: ""
      };
    }

    try {
      const bucket = client.storage.from(
        supabaseConfig.bucket
      );

      const [previewResult, downloadResult] =
        await Promise.all([
          bucket.createSignedUrl(
            document.file_path,
            3600
          ),

          bucket.createSignedUrl(
            document.file_path,
            3600,
            { download: true }
          )
        ]);

      if (previewResult.error) {
        console.error(
          "Erreur de génération de l'aperçu :",
          document.file_name,
          previewResult.error
        );
      }

      if (downloadResult.error) {
        console.error(
          "Erreur de génération du téléchargement :",
          document.file_name,
          downloadResult.error
        );
      }

      return {
        ...document,

        preview_url:
          previewResult.data?.signedUrl || "",

        download_url:
          downloadResult.data?.signedUrl || ""
      };

    } catch (error) {
      console.error(
        "Erreur de traitement du document :",
        document.file_name,
        error
      );

      return {
        ...document,
        preview_url: "",
        download_url: ""
      };
    }
  }

  // ==========================================
  // CHARGEMENT DES DOCUMENTS SUPABASE
  // ==========================================

  async function loadDocuments() {
    grid.innerHTML = `
      <div class="empty-state">
        <p>Chargement des publications...</p>
      </div>
    `;

    try {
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
        .order("created_at", {
          ascending: false
        });

      if (error) {
        console.error("Erreur Supabase :", error);

        showMessage(
          "Bibliothèque momentanément indisponible",
          "La connexion à la base de données ou ses autorisations doivent être vérifiées."
        );

        return;
      }

      const rawDocuments = data || [];

      updateCategories(rawDocuments);

      if (!rawDocuments.length) {
        documents = [];

        showMessage(
          "Aucune publication disponible",
          "Les documents académiques seront affichés ici dès leur publication."
        );

        return;
      }

      const signedDocuments = await Promise.all(
        rawDocuments.map(createDocumentUrls)
      );

      documents = signedDocuments;

      render();

    } catch (error) {
      console.error(
        "Erreur générale de chargement :",
        error
      );

      showMessage(
        "Une erreur est survenue",
        "Impossible de charger les publications. Veuillez réessayer ultérieurement."
      );
    }
  }

  // ==========================================
  // DÉMARRAGE
  // ==========================================

  loadDocuments();

})();
