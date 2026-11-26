plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.thingsfactory.gatekeeper.pda"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.thingsfactory.gatekeeper.pda"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.2.0"
        // Supply a production API via -PGATEKEEPER_API_BASE_URL=https://your-service.example
        val api = (project.findProperty("GATEKEEPER_API_BASE_URL") as String? ?: "").trimEnd('/')
        buildConfigField("String", "API_BASE_URL", "\"${api}\"")
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"692227456733-b54n153n7dgs13iuuhajnb4n6ae3bl8i.apps.googleusercontent.com\"")
        buildConfigField("String", "GOOGLE_ANDROID_CLIENT_ID", "\"692227456733-p1ihhm9fustt88f2trjviual3qhb6pro.apps.googleusercontent.com\"")
    }
    // Keep x86/emulator UI builds installable without ARM-only supplier binaries.
    flavorDimensions += "reader"
    productFlavors {
        create("preview") {
            dimension = "reader"
            buildConfigField("boolean", "LF125_HARDWARE_ENABLED", "false")
        }
        create("pda") {
            dimension = "reader"
            buildConfigField("boolean", "LF125_HARDWARE_ENABLED", "true")
            ndk { abiFilters += "arm64-v8a" }
        }
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildTypes {
        getByName("release") {
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
