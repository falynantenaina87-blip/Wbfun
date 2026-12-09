# Robot Compilateur & Signature Inchangée (GitHub Releases)

Le workflow `.github/workflows/release.yml` se déclenche automatiquement :
- **À chaque push / pull request** : compile, teste et produit le bundle Web léger (ainsi que l'APK signé si les secrets sont configurés).
- **À chaque tag `v*`** (ex. `git tag v1.0.0 && git push --tags`) ou via **Actions > Run workflow** avec un tag : publie la **GitHub Release** officielle avec :
  1. **`wall-block-web-offline-lite.zip`** : version Web PWA 100 % hors-ligne minifiée.
  2. **`wall-block-android-lite.apk`** : APK Android léger (R8 `minifyEnabled` + `shrinkResources`) signé avec votre certificat permanent.
  3. **`SHA256SUMS.txt`** : somme de contrôle cryptographique de chaque fichier publié.

## Vérifier dans l'onglet GitHub Actions
1. Vérifiez que le dossier `.github/workflows/release.yml` est bien présent sur votre branche par défaut (`main` ou `master`) dans GitHub.
2. Si c'est un fork ou un nouveau dépôt, assurez-vous dans **Actions** que les workflows sont activés (*"I understand my workflows, go ahead and enable them"*), puis poussez un commit ou cliquez sur **Run workflow**.

## Préserver une signature propre et inchangée (à faire 1 seule fois)

Pour que chaque mise à jour Android conserve **exactement la même signature** (obligatoire pour mettre à jour l'application sans la désinstaller), générez un keystore permanent une seule fois sur votre machine :

```bash
keytool -genkeypair -v -keystore wallblock-release.jks -alias wallblock -keyalg RSA -keysize 2048 -validity 10000
base64 -w 0 wallblock-release.jks
```

Ajoutez ensuite ces **4 Secrets** dans GitHub (`Settings > Secrets and variables > Actions`) :
- `ANDROID_KEYSTORE_BASE64` : la chaîne Base64 générée ci-dessus
- `ANDROID_KEYSTORE_PASSWORD` : le mot de passe du keystore
- `ANDROID_KEY_ALIAS` : `wallblock`
- `ANDROID_KEY_PASSWORD` : le mot de passe de la clé

> ⚠️ Ne perdez pas ce fichier `.jks` et ne le commitez jamais dans Git. Tant que ces 4 Secrets restent identiques, le robot compilateur garantit une signature SHA-256 propre et inchangée à chaque release.
