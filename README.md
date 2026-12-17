# Portail académique — RANDRIAMIHARY Jean Elino

Version de départ du design Academic Prestige : bleu nuit, blanc, or doux, avec bascule clair/sombre.

## Fichiers
- `index.html` : site public.
- `style.css` : design responsive et thèmes clair/sombre.
- `app.js` : recherche, filtres, affichage des publications.
- `admin.html` / `admin.js` : interface de connexion et formulaire d'ajout.
- `config.js` : configuration publique Supabase.

## Configuration
1. Ouvrir `config.js`.
2. Remplacer `REMPLACER_PAR_VOTRE_CLE_PUBLIABLE` par la clé `sb_publishable_...` du projet Supabase.
3. Vérifier l'URL du projet et le nom du bucket `publications`.

## Important : backend à terminer avant mise en production
Cette interface suppose l'existence de :
- la table `public.documents` avec les colonnes utilisées dans `app.js` et `admin.js`;
- la table `public.site_admins` avec `user_id` correspondant à `auth.users.id`;
- un bucket Storage nommé `publications`;
- les politiques RLS et Storage appropriées pour que seuls les administrateurs autorisés puissent ajouter/modifier/supprimer et que les visiteurs ne puissent télécharger que les documents publiés.

La clé publiable est destinée au navigateur, mais elle ne remplace jamais les politiques de sécurité. Ne jamais ajouter une clé `sb_secret_...`, `service_role` ou un mot de passe de base de données à un fichier public.

L'interface d'administration n'est pas encore prête à être utilisée tant que les politiques et l'utilisateur administrateur n'ont pas été configurés et testés.

## Déploiement GitHub Pages
Téléverser les fichiers du site dans le dépôt GitHub Pages en conservant les fichiers existants, notamment vos documents. Ne pas supprimer ni remplacer un document déjà présent.
