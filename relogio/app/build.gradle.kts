import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("io.github.takahirom.roborazzi")
}

// a chave que assina o app fica fora do projeto e nunca vai para o Git
val segredos = file("C:/Treino-segredos/assinatura.properties")

android {
    namespace = "io.github.vivicius.treino"
    compileSdk { version = release(37) { minorApiLevel = 1 } }
    defaultConfig {
        applicationId = "io.github.vivicius.treino"
        minSdk = 34 // o Galaxy Watch 7 já nasceu nessa versão
        targetSdk = 36
        versionCode = 2
        versionName = "1.1"
    }
    signingConfigs {
        if (segredos.exists()) create("meu") {
            val p = Properties().apply { segredos.inputStream().use { load(it) } }
            storeFile = file(p.getProperty("arquivo")); storePassword = p.getProperty("senha"); keyAlias = p.getProperty("nome"); keyPassword = p.getProperty("senha")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false // sem encolher: o que foi testado é exatamente o que vai para o relógio
            signingConfig = signingConfigs.findByName("meu") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    buildFeatures { compose = true; buildConfig = true }
    testOptions { unitTests { isIncludeAndroidResources = true; all { it.maxHeapSize = "1536m"; it.systemProperty("robolectric.pixelCopyRenderMode", "hardware") } } }
    lint { abortOnError = false; checkReleaseBuilds = false }
    packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
}

// ./gradlew :app:pronto monta o app e deixa onde o instalador procura
tasks.register<Copy>("pronto") { dependsOn("assembleRelease"); from(layout.buildDirectory.file("outputs/apk/release/app-release.apk")); into(rootDir.parentFile.resolve("pronto")); rename { "treino.apk" } }

dependencies {
    implementation(project(":nucleo"))
    implementation(platform("androidx.compose:compose-bom:2026.12.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.wear.compose:compose-material3:1.7.2")
    implementation("androidx.wear.compose:compose-foundation:1.7.2")
    implementation("androidx.activity:activity-compose:1.13.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.11.1")
    implementation("androidx.core:core-ktx:1.20.0")
    implementation("androidx.health:health-services-client:1.1.0")
    implementation("androidx.concurrent:concurrent-futures-ktx:1.3.0")
    implementation("androidx.wear:wear:1.4.0")
    implementation("androidx.wear:wear-ongoing:1.1.1")
    implementation("androidx.wear:wear-input:1.2.0")
    implementation("androidx.work:work-runtime-ktx:2.12.0")
    debugImplementation("androidx.compose.ui:ui-test-manifest")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("io.github.takahirom.roborazzi:roborazzi:1.85.0")
    testImplementation("io.github.takahirom.roborazzi:roborazzi-compose:1.85.0")
}
