# Robot Compilateur & Signature Inchangée (GitHub Releases)

Le workflow `.github/workflows/release.yml` compile automatiquement :
1. **`wall-block-web-offline-lite.zip`** : version Web PWA 100 % hors-ligne minifiée après exécution de `tsc --noEmit` et de tous les tests moteur.
2. **`wall-block-android-lite.apk`** : APK Android léger (avec `minifyEnabled true` et `shrinkResources true` via R8) signé avec un certificat unique et permanent.
3. **`SHA256SUMS.txt`** : somme de contrôle cryptographique de chaque fichier publié.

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

> ⚠️ Ne perdez pas ce fichier `.jks` et ne le commitez jamais dans Git. Tant que ces 4 Secrets restent identiques, le robot compilateur garantit une signature SHA-256 propre et inchangée à chaque tag (`git tag v1.0.0 && git push --tags`).
