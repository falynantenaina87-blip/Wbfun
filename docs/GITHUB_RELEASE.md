# Compilation de l'APK Android (Prête à être installée)

Le robot compilateur (`.github/workflows/release.yml`) génère automatiquement votre application Android :

- **Aucune clé ni signature manuelle n'est requise** : l'APK est signée automatiquement pendant la compilation (`apksigner` V1+V2+V3) afin d'être **immédiatement installable** sur n'importe quel smartphone ou tablette Android sans aucune manipulation de votre part.
- **Taille allégée** : le compilateur active la minification R8 (`minifyEnabled true` et `shrinkResources true`) pour une application légère et fluide.

---

## Comment récupérer votre APK prête à être installée ?

### Méthode 1 : Directement depuis l'onglet Actions (à chaque push ou test)
1. Rendez-vous sur votre dépôt GitHub, dans l'onglet **Actions**.
2. Cliquez sur la dernière exécution terminée (intitulée *Robot Compilateur & Release*).
3. Descendez tout en bas de la page dans la section **Artifacts**.
4. Cliquez sur **`wall-block-android-lite-apk`** pour télécharger votre fichier `.apk` prêt à être installé sur votre téléphone !

### Méthode 2 : Depuis la section Releases (versions officielles)
- Si vous créez un tag (ex. `v1.0.0`) ou lancez le workflow manuellement en renseignant un tag dans **Run workflow**, l'APK signée `wall-block-android-lite.apk` ainsi que l'archive Web hors-ligne `wall-block-web-offline-lite.zip` seront automatiquement publiées dans la section **Releases** de votre dépôt GitHub.

---

*(Optionnel)* Si un jour vous disposez d'un certificat personnel spécifique et souhaitez l'utiliser à la place du certificat automatique permanent, vous pouvez simplement ajouter les 4 secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` dans les réglages de votre dépôt.
