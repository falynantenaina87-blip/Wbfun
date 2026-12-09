// Script d'optimisation et d'ajustement Android exécuté lors de la compilation CI/CD
const fs = require('fs');
const path = require('path');

function prepareAndroid() {
  console.log('[prepare-android] Début de la configuration Android...');

  // 1. android/gradle.properties (activer Jetifier pour AndroidX)
  const propPath = path.resolve('android/gradle.properties');
  if (fs.existsSync(propPath)) {
    let props = fs.readFileSync(propPath, 'utf8');
    if (!props.includes('android.enableJetifier')) {
      props += '\nandroid.enableJetifier=true\n';
      fs.writeFileSync(propPath, props, 'utf8');
      console.log('[prepare-android] android.enableJetifier=true ajouté dans gradle.properties');
    }
  } else {
    console.warn('[prepare-android] Avertissement: android/gradle.properties introuvable');
  }

  // 2. android/app/build.gradle (R8, versioning, exclusion des classes Kotlin dupliquées)
  const gradlePath = path.resolve('android/app/build.gradle');
  if (fs.existsSync(gradlePath)) {
    let content = fs.readFileSync(gradlePath, 'utf8');

    // Récupérer tag de version et numéro de run
    let tag = (process.env.GITHUB_REF_NAME || '1.0.0').replace(/^v/, '');
    if (!/^\d+(\.\d+)*$/.test(tag)) {
      tag = '1.0.0';
    }
    const runNum = process.env.GITHUB_RUN_NUMBER || '1';

    // Remplacer versionCode et versionName
    content = content.replace(/versionCode(\s*=?\s*)\d+/, `versionCode$1${runNum}`);
    content = content.replace(/versionName(\s*=?\s*)"[^"]+"/, `versionName$1"${tag}"`);

    // Activer l'amincissement R8 (shrinkResources & minifyEnabled)
    content = content.replace(
      /minifyEnabled\s+false/,
      'minifyEnabled true\n            shrinkResources true'
    );

    // Résoudre l'erreur de duplicate classes entre kotlin-stdlib et les anciens jdk7/jdk8
    const extraConfig = `
configurations.all {
    exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib-jdk7'
    exclude group: 'org.jetbrains.kotlin', module: 'kotlin-stdlib-jdk8'
}
`;
    if (!content.includes('configurations.all')) {
      content += extraConfig;
      console.log('[prepare-android] Exclusions kotlin-stdlib-jdk7/8 ajoutées');
    }

    fs.writeFileSync(gradlePath, content, 'utf8');
    console.log(`[prepare-android] build.gradle mis à jour (v${tag}, code ${runNum}, R8 activé)`);
  } else {
    console.warn('[prepare-android] Avertissement: android/app/build.gradle introuvable');
  }

  console.log('[prepare-android] Configuration Android terminée avec succès.');
}

prepareAndroid();
