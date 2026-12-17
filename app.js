(() => {
  const root = document.documentElement;
  const themeButton = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");
  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const savedTheme = localStorage.getItem("academic-theme");
  root.dataset.theme = savedTheme === "dark" ? "dark" : "light";
  function updateThemeIcon() {
    if (themeIcon) themeIcon.textContent = root.dataset.theme === "dark" ? "☀" : "☾";
  }
  updateThemeIcon();
  themeButton?.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("academic-theme", root.dataset.theme);
    updateThemeIcon();
  });
  menuToggle?.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  mainNav?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => mainNav.classList.remove("open")));

  const grid = document.getElementById("documentGrid");
  if (!grid || !window.supabase || !window.SUPABASE_PUBLISHABLE_KEY ||
      window.SUPABASE_PUBLISHABLE_KEY.startsWith("REMPLACER_")) return;

  const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
  const search = document.getElementById("searchInput");
  const category = document.getElementById("categoryFilter");
  const type = document.getElementById("typeFilter");
  let documents = [];

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const formatSize = bytes => {
    if (!bytes) return "";
    const units = ["o","Ko","Mo","Go"]; let n = bytes, i = 0;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
  };
  function render() {
    const q = (search?.value || "").toLowerCase().trim();
    const cat = category?.value || "";
    const ext = (type?.value || "").toUpperCase();
    const shown = documents.filter(d => {
      const text = `${d.title} ${d.description || ""} ${d.category || ""}`.toLowerCase();
      const fileType = (d.file_type || d.file_name?.split(".").pop() || "").toUpperCase();
      return (!q || text.includes(q)) && (!cat || d.category === cat) && (!ext || fileType === ext);
    });
    document.getElementById("resultCount").textContent = `${shown.length} publication(s)`;
    if (!shown.length) {
      grid.innerHTML = `<div class="empty-state"><span class="empty-icon">⌕</span><h3>Aucun document trouvé</h3><p>Essayez un autre mot-clé ou modifiez les filtres.</p></div>`;
      return;
    }
    grid.innerHTML = shown.map(d => {
      const extn = (d.file_type || d.file_name?.split(".").pop() || "FICHIER").toUpperCase();
      return `<article class="doc-card"><div class="doc-top"><span class="file-badge">${esc(extn)}</span><span class="doc-category">${esc(d.category || "Publication")}</span></div><h3>${esc(d.title)}</h3><p>${esc(d.description || "Document académique disponible en téléchargement.")}</p><div class="doc-footer"><span>${formatSize(d.file_size)}</span><a class="download-link" href="${esc(d.download_url || "#")}" target="_blank" rel="noopener">Télécharger ↗</a></div></article>`;
    }).join("");
  }
  [search, category, type].forEach(el => el?.addEventListener("input", render));

  async function loadDocuments() {
    const { data, error } = await client.from("documents")
      .select("id,title,description,category,file_name,file_path,file_type,file_size,created_at")
      .eq("published", true).order("created_at", { ascending: false });
    if (error) {
      grid.innerHTML = `<div class="empty-state"><h3>Bibliothèque momentanément indisponible</h3><p>La connexion à la base de données ou ses autorisations doivent encore être configurées.</p></div>`;
      return;
    }
    documents = data || [];
    const categories = [...new Set(documents.map(d => d.category).filter(Boolean))].sort();
    category.innerHTML = `<option value="">Toutes les catégories</option>` + categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    // Les URL signées seront activées après configuration des règles Storage.
    const signed = await Promise.all(documents.map(async d => {
      const { data: urlData } = await client.storage.from(window.SUPABASE_BUCKET).createSignedUrl(d.file_path, 3600);
      return { ...d, download_url: urlData?.signedUrl || "#" };
    }));
    documents = signed;
    render();
  }
  loadDocuments();
})();