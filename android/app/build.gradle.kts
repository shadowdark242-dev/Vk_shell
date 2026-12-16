plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Версия приложения = версия юзерскрипта (@version), номер сборки — номер запуска GitHub Actions
val userscript = rootProject.file("../userscript/vk-mod.user.js")
val scriptVersion: String = Regex("""@version\s+(\S+)""").find(userscript.readText())?.groupValues?.get(1) ?: "0.0"
val buildNumber: Int = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

// Ключ подписи приходит из секретов репозитория (см. .github/workflows/android.yml).
// Без него — отладочная подпись (тогда обновить поверх старой версии не получится).
val releaseKeystore = rootProject.file("release.jks")

android {
    namespace = "dev.vkshell.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "dev.vkshell.app"
        minSdk = 26
        // 34, а не 35: на Android 15 при targetSdk 35 включается принудительный edge-to-edge,
        // и шапка оболочки уезжает под статус-бар
        targetSdk = 34
        versionCode = buildNumber
        versionName = "$scriptVersion ($buildNumber)"
    }

    signingConfigs {
        create("release") {
            if (releaseKeystore.exists()) {
                storeFile = releaseKeystore
                storePassword = System.getenv("SIGNING_STORE_PASSWORD")
                keyAlias = System.getenv("SIGNING_KEY_ALIAS") ?: "vkshell"
                keyPassword = System.getenv("SIGNING_KEY_PASSWORD") ?: System.getenv("SIGNING_STORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (releaseKeystore.exists()) signingConfigs.getByName("release")
                            else signingConfigs.getByName("debug")
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    // Юзерскрипт кладётся в assets прямо из папки userscript/ — один исходник для браузера и приложения
    sourceSets["main"].assets.srcDirs("src/main/assets", "../../userscript")

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
