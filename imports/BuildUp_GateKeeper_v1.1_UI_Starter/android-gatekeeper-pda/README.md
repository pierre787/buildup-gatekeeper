# BuildUp! GateKeeper PDA — native Kotlin UI starter

Open `android-gatekeeper-pda` in Android Studio (JDK 17, Android SDK 35). Sync Gradle and run on an Android 13+ test device. Pure Jetpack Compose UI: large explicit IN/OUT buttons, demonstration state validation, worker enrollment, FR/EN selector. This is **not** a deployable RFID application yet.

Required production work: integrate Rayfine EM4100/TK4100 reader through vendor SDK or keyboard wedge after compatibility confirmation; Google identity; authenticated HTTPS; site/checkpoint binding; secure Android keystore; background/offline queue, dedup and replay; hardware testing. Never use simulation to confirm a real passage. Do not embed service credentials. No Google Play release until production validation.

The only Android source code in the original v1.0 package was `android-reference/MainActivity-legacy.kt`; this project is a NEW independent starter, not a replacement for that reference.
