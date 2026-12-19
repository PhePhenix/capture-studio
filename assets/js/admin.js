const photoForm = document.querySelector("#admin-form");
const photoInput = document.querySelector("#photo");
const preview = document.querySelector("#preview");
const photoMessage = document.querySelector("#photo-message");

document.querySelectorAll(".admin-nav button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".admin-nav button").forEach((item) => item.classList.remove("active"));
    document.querySelectorAll(".dashboard-panel").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document.querySelector(`#panel-${button.dataset.panel}`).classList.add("active");
    document.querySelector("#admin-heading").textContent = button.textContent;
  });
});

photoInput.addEventListener("change", () => {
  const file = photoInput.files[0];
  if (!file) return;
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");
  document.querySelector("#dropzone-label").textContent = file.name;
});

const githubHeaders = (token) => ({ Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" });
const utf8Base64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

async function createBranch(repo, token, prefix) {
  const repoResponse = await fetch(`https://api.github.com/repos/${repo}`, { headers: githubHeaders(token) });
  if (!repoResponse.ok) throw new Error("Dépôt ou jeton GitHub invalide.");
  const repoData = await repoResponse.json();
  const branch = repoData.default_branch;
  const baseResponse = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${branch}`, { headers: githubHeaders(token) });
  if (!baseResponse.ok) throw new Error("Impossible de lire la branche principale.");
  const base = await baseResponse.json();
  const branchName = `${prefix}/${Date.now()}`;
  const branchResponse = await fetch(`https://api.github.com/repos/${repo}/git/refs`, {
    method: "POST", headers: githubHeaders(token), body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: base.object.sha })
  });
  if (!branchResponse.ok) throw new Error("Impossible de créer la branche.");
  return { branch, branchName };
}

async function putFile(repo, token, branchName, path, content, message, alreadyBase64 = false) {
  const existingResponse = await fetch(
    `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branchName)}`,
    { headers: githubHeaders(token) }
  );
  let sha;
  if (existingResponse.ok) {
    sha = (await existingResponse.json()).sha;
  } else if (existingResponse.status !== 404) {
    const error = await existingResponse.json();
    throw new Error(error.message || `Impossible de vérifier ${path}.`);
  }

  const contentBase64 = alreadyBase64 ? content : utf8Base64(content);
  const payload = { message, branch: branchName, content: contentBase64 };
  if (sha) payload.sha = sha;
  const response = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: "PUT", headers: githubHeaders(token), body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || `Impossible d’enregistrer ${path}.`);
  }
}

async function createPullRequest(repo, token, branch, branchName, title, body) {
  const response = await fetch(`https://api.github.com/repos/${repo}/pulls`, {
    method: "POST", headers: githubHeaders(token), body: JSON.stringify({ title, head: branchName, base: branch, body })
  });
  if (!response.ok) throw new Error("Impossible de créer la Pull Request.");
  return response.json();
}

photoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const values = new FormData(photoForm);
  const repo = values.get("repo").trim();
  const token = values.get("token").trim();
  const file = values.get("photo");
  photoMessage.textContent = "Préparation de la demande…";
  try {
    const { branch, branchName } = await createBranch(repo, token, "photo");
    const extension = file.name.split(".").pop().toLowerCase().replace("jpeg", "jpg");
    const safeTitle = values.get("title").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "photo";
    const photoPath = `photos/${Date.now()}-${safeTitle}.${extension}`;
    const bytes = await file.arrayBuffer();
    const binary = btoa(String.fromCharCode(...new Uint8Array(bytes)));
    await putFile(repo, token, branchName, photoPath, binary, `Ajouter ${values.get("title")}`, true);

    const metadata = { title: values.get("title"), category: values.get("category"), series: values.get("series") || "", date: values.get("date") || "", description: values.get("description") || "", photo: photoPath, status: "pending" };
    await putFile(repo, token, branchName, `photo-requests/${safeTitle}-${Date.now()}.json`, JSON.stringify(metadata, null, 2), `Préparer ${values.get("title")} pour validation`);
    const pr = await createPullRequest(repo, token, branch, branchName, `Nouvelle photo : ${values.get("title")}`, `Photo proposée pour la catégorie **${values.get("category")}**.\n\n- Vérifier l’image\n- Fusionner pour publier`);
    photoMessage.innerHTML = `Demande créée : <a href="${pr.html_url}" target="_blank" rel="noopener">ouvrir la Pull Request</a>`;
  } catch (error) { photoMessage.textContent = error.message; }
});

async function loadConfig() {
  try {
    const response = await fetch(`site-config.json?v=${Date.now()}`);
    if (!response.ok) return;
    const config = await response.json();
    Object.entries(config).forEach(([name, value]) => {
      document.querySelectorAll(`[name="${name}"]`).forEach((field) => { field.value = value; });
    });
  } catch (error) { console.warn(error); }
}
loadConfig();

function wireConfigForm(formId, messageId, prefix) {
  const form = document.querySelector(formId);
  const message = document.querySelector(messageId);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const repo = values.get("repo").trim();
    const token = values.get("token").trim();
    message.textContent = "Préparation de la demande…";
    try {
      const { branch, branchName } = await createBranch(repo, token, prefix);
      const response = await fetch(`site-config.json?v=${Date.now()}`);
      const current = response.ok ? await response.json() : {};
      form.querySelectorAll("input[name], textarea[name], select[name]").forEach((field) => {
        if (!["repo", "token"].includes(field.name)) current[field.name] = field.value;
      });
      await putFile(repo, token, branchName, "site-config.json", JSON.stringify(current, null, 2), `Mettre à jour la configuration ${prefix}`);
      const pr = await createPullRequest(repo, token, branch, branchName, prefix === "settings" ? "Modifier les réglages du site" : "Modifier les textes du site", "Fusionner cette demande pour appliquer les modifications sur GitHub Pages.");
      message.innerHTML = `Demande créée : <a href="${pr.html_url}" target="_blank" rel="noopener">ouvrir la Pull Request</a>`;
    } catch (error) { message.textContent = error.message; }
  });
}
wireConfigForm("#settings-form", "#settings-message", "settings");
wireConfigForm("#content-form", "#content-message", "content");
