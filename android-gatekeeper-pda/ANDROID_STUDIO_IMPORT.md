# Loading v1.2 in Android Studio (Mac Apple Silicon)

## Recommended: open v1.2 as a new project
1. Unzip the release and keep the working v1.1 folder untouched.
2. In Android Studio select File > Open and choose `android-gatekeeper-pda` **folder** in the v1.2 package.
3. This archive contains `gradle/wrapper/gradle-wrapper.properties`, set to Gradle **8.13**. Since the original starter package did not contain the Gradle wrapper launcher JAR/scripts, if Android Studio says the wrapper is missing, **copy the `gradle-wrapper.jar` file from your working v1.1 project** into this new project's `gradle/wrapper/` folder; then sync again. Alternatively, use the Android Studio Generate Gradle Wrapper action if available. Do not edit Java or Kotlin manually.
4. Set Gradle JDK to **JDK 17**. Gradle 8.13 is not compatible with running on Java 25.
5. Run `app` on the existing Android emulator.
6. On the sign-in screen, choose **Preview UI (debug only)** to review the changes. This does not log in or save data.

## Testing real Google sign-in
Set your GateKeeper Replit HTTPS API URL as documented in README.md, and implement the two endpoints in `docs/PDA_V1_2_API_CONTRACT.md`. Real sign-in will not work until the API exists and the SHA-1 fingerprint matches the OAuth client in Google Cloud.

## Note for existing working project
If opening the fresh project causes wrapper sync problems, use Finder to copy the `app/src/main/java/com/thingsfactory/gatekeeper/pda/MainActivity.kt` file, `app/build.gradle.kts`, root `build.gradle.kts`, `settings.gradle.kts` and `app/src/main/AndroidManifest.xml` from v1.2 into a **copy** of your working v1.1 project. Keep its existing `gradlew`, `gradlew.bat`, and `gradle/wrapper/gradle-wrapper.jar`. Change its wrapper properties distributionUrl to `gradle-8.13-bin.zip` and set JDK 17. Then synchronize.
