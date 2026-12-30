// O Kotlin já vem dentro do plugin do Android; estes plugins só acertam a versão dele.
plugins {
    id("com.android.application") version "9.5.3" apply false
    id("org.jetbrains.kotlin.jvm") version "2.5.0" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.5.0" apply false
    id("org.jetbrains.kotlin.plugin.serialization") version "2.5.0" apply false
    id("io.github.takahirom.roborazzi") version "1.85.0" apply false
}
