package com.thingsfactory.gatekeeper.pda

import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import com.thingsfactory.gatekeeper.pda.rfid.Lf125Reader
import com.thingsfactory.gatekeeper.pda.rfid.Lf125ReaderPanel

private val accent = Color(0xFFFF0012)
private val success = Color(0xFF137C4A)
private val charcoal = Color(0xFF202124)
private val slate = Color(0xFF303338)

class MainActivity : ComponentActivity() {
    private val reader by lazy {
        val handler = Handler(Looper.getMainLooper())
        Lf125Reader { command -> handler.post(command); Unit }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { GateKeeperApp(reader) }
    }

    override fun onPause() {
        reader.stop()
        super.onPause()
    }

    override fun onDestroy() {
        reader.close()
        super.onDestroy()
    }
}

private class Copy(private val lang: String) {
    fun of(en: String, fr: String) = if (lang == "fr") fr else en
}

private data class OperatorSession(val displayName: String, val backendToken: String)
private data class WorkerForm(
    val first: String = "", val last: String = "", val employer: String = "",
    val employee: String = "", val emergency: String = "", val phone: String = "", val uid: String = ""
) {
    fun isComplete() = listOf(first,last,employer,employee,emergency,phone,uid).all { it.trim().isNotEmpty() }
}

@Composable
private fun GateKeeperApp(reader: Lf125Reader) {
    val context = LocalContext.current
    val preferences = remember { context.getSharedPreferences("gatekeeper_pda_settings", Context.MODE_PRIVATE) }
    var lang by remember { mutableStateOf(preferences.getString("language", "en") ?: "en") }
    var dark by remember { mutableStateOf(preferences.getBoolean("dark", true)) }
    var pdaName by remember { mutableStateOf(preferences.getString("name", "GateKeeper PDA 01") ?: "GateKeeper PDA 01") }
    var asset by remember { mutableStateOf(preferences.getString("asset", "TF-PDA-001") ?: "TF-PDA-001") }
    // Full HEX preserves all 40 bits. Decimal is available only as an explicit
    // supplier-compatibility choice, and must match the central registry format.
    var hexIds by remember { mutableStateOf(preferences.getBoolean("rfid_hex", true)) }
    var page by remember { mutableStateOf("home") }
    var session by remember { mutableStateOf<OperatorSession?>(null) }
    var debugPreview by remember { mutableStateOf(false) }
    var confirmLogout by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var notice by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val t = Copy(lang)
    val scheme = if (dark) darkColorScheme(primary=accent,background=charcoal,surface=slate) else lightColorScheme(primary=accent)

    fun logout() {
        reader.stop()
        session = null
        debugPreview = false
        page = "home"
        notice = ""
        confirmLogout = false
        // Session is memory-only and is discarded immediately. No device-wide Google logout.
    }
    MaterialTheme(colorScheme=scheme) {
        Column(
            Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)
                .verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement=Arrangement.spacedBy(14.dp)
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.SpaceBetween, verticalAlignment=Alignment.CenterVertically) {
                Column {
                    Text("BuildUp!", fontSize=28.sp, fontWeight=FontWeight.Bold, color=accent)
                    Text("GATEKEEPER PDA  •  v1.2", fontSize=11.sp, letterSpacing=1.4.sp)
                }
                Row(verticalAlignment=Alignment.CenterVertically) {
                    TextButton(onClick={lang="fr";preferences.edit().putString("language",lang).apply()}) { Text("FR",color=if(lang=="fr") accent else MaterialTheme.colorScheme.onSurface) }
                    TextButton(onClick={lang="en";preferences.edit().putString("language",lang).apply()}) { Text("EN",color=if(lang=="en") accent else MaterialTheme.colorScheme.onSurface) }
                    TextButton(onClick={page="settings"}) { Text("⚙",fontSize=26.sp) }
                    if(session != null || debugPreview) TextButton(onClick={confirmLogout=true}) { Text("⇥",fontSize=26.sp,color=accent) }
                }
            }
            if (debugPreview) {
                Surface(color=Color(0xFF6D4B00),shape=RoundedCornerShape(8.dp)) {
                    Text(t.of("DEBUG UI PREVIEW — NOT AUTHENTICATED; NO DATA SAVED", "APERÇU DÉVELOPPEMENT — NON AUTHENTIFIÉ; AUCUNE DONNÉE SAUVEGARDÉE"),Modifier.padding(10.dp),color=Color.White,fontSize=11.sp)
                }
            }
            if(page == "settings") {
                Text(t.of("Device Settings","Paramètres de l'appareil"),fontSize=23.sp,fontWeight=FontWeight.Bold)
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Text(t.of("Dark mode","Mode sombre"),Modifier.weight(1f))
                    Switch(checked=dark,onCheckedChange={dark=it;preferences.edit().putBoolean("dark",it).apply()})
                }
                OutlinedTextField(value=pdaName,onValueChange={pdaName=it;preferences.edit().putString("name",it).apply()},label={Text(t.of("PDA Name","Nom du PDA"))},modifier=Modifier.fillMaxWidth(),singleLine=true)
                OutlinedTextField(value=asset,onValueChange={asset=it;preferences.edit().putString("asset",it).apply()},label={Text(t.of("PDA Asset Number","Numéro d'actif PDA"))},modifier=Modifier.fillMaxWidth(),singleLine=true)
                Row(verticalAlignment=Alignment.CenterVertically) {
                    Text(t.of("RFID: full 40-bit HEX IDs","RFID : identifiants HEX 40 bits"),Modifier.weight(1f))
                    Switch(checked=hexIds,onCheckedChange={hexIds=it;preferences.edit().putBoolean("rfid_hex",it).apply()})
                }
                Text(t.of(
                    "Off = supplier 10-digit decimal (lower 32 bits). Use one format across all PDAs and the registry. Confirm with real cards before enrollment; changing format does not migrate saved assignments.",
                    "Désactivé = décimal fournisseur à 10 chiffres (32 bits bas). Utilisez le même format sur les PDA et au registre. Vérifiez avec de vraies cartes avant inscription; changer le format ne migre pas les assignations."),
                    fontSize=12.sp)
                Text(t.of("Settings are stored on this device. Central device registry synchronization is not connected yet.","Ces paramètres sont conservés sur cet appareil. La synchronisation centrale n'est pas encore connectée."),fontSize=12.sp)
                OutlinedButton(onClick={page="home"},modifier=Modifier.fillMaxWidth()) { Text(t.of("Back","Retour")) }
            } else if(session == null && !debugPreview) {
                Spacer(Modifier.height(28.dp))
                Text(t.of("Operator sign-in required","Connexion de l'opérateur obligatoire"),fontSize=24.sp,fontWeight=FontWeight.Bold)
                Text(t.of("Only approved GateKeeper operators can access the PDA.","Seuls les opérateurs GateKeeper autorisés peuvent utiliser le PDA."))
                Button(onClick={
                    busy=true;notice=""
                    scope.launch {
                        try {
                            if(BuildConfig.API_BASE_URL.isBlank()) throw IllegalStateException(t.of("Replit authentication URL is not configured. See README.","L'URL d'authentification Replit n'est pas configurée. Voir README."))
                            val option = GetSignInWithGoogleOption.Builder(BuildConfig.GOOGLE_WEB_CLIENT_ID).build()
                            val result = CredentialManager.create(context).getCredential(context,GetCredentialRequest.Builder().addCredentialOption(option).build())
                            val credential = result.credential
                            if(credential !is CustomCredential || credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) throw IllegalStateException(t.of("Google did not return an ID token.","Google n'a pas retourné de jeton d'identité."))
                            val idToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
                            val response = exchangeToken(idToken,pdaName,asset)
                            session = response
                            page="home"
                        } catch(e:Exception) { notice=e.message ?: t.of("Sign-in failed","Échec de la connexion") }
                        finally { busy=false }
                    }
                },enabled=!busy,modifier=Modifier.fillMaxWidth().height(58.dp)) { Text(if(busy)t.of("Signing in…","Connexion…") else t.of("Sign in with Google","Se connecter avec Google")) }
                if(notice.isNotBlank()) Text(notice,color=accent)
                if(BuildConfig.DEBUG) {
                    HorizontalDivider()
                    Text(t.of("UI development only","Développement de l'interface seulement"),fontSize=12.sp)
                    OutlinedButton(onClick={debugPreview=true;notice=""},modifier=Modifier.fillMaxWidth()) { Text(t.of("Preview UI (debug only)","Aperçu UI (débogage seulement)")) }
                }
                Text(t.of("Google authentication and approval are mandatory for real operations.","L'authentification Google et l'autorisation sont obligatoires pour les opérations réelles."),fontSize=12.sp)
            } else if(page == "home") {
                if(session != null) Text(t.of("Operator: ","Opérateur : ")+session!!.displayName,fontSize=12.sp)
                Text(pdaName+"  •  "+asset,fontSize=12.sp)
                Text(t.of("SELECT PASSAGE DIRECTION","CHOISIR LE SENS DU PASSAGE"),fontWeight=FontWeight.Bold)
                PassagePanel(t,debugPreview,session,reader,hexIds,onRegister={page="enroll"})
            } else if(page == "enroll") {
                EnrollmentPanel(t,debugPreview,session,reader,hexIds,onBack={page="home"})
            }
            Text(t.of("125 kHz adapter • physical PDA validation pending • passage API not connected","Adaptateur 125 kHz • validation sur PDA en attente • API des passages non connectée"),fontSize=11.sp,textAlign=TextAlign.Center,modifier=Modifier.fillMaxWidth())
        }
        if(confirmLogout) AlertDialog(
            onDismissRequest={confirmLogout=false},
            title={Text(t.of("Log out?","Se déconnecter ?"))},
            text={Text(t.of("End this GateKeeper session? Pending offline transactions must remain securely queued when implemented.","Terminer cette session GateKeeper ? Les transactions hors ligne devront être conservées de façon sécurisée après leur implantation."))},
            confirmButton={TextButton(onClick={logout()}) { Text(t.of("Log out","Déconnexion")) }},
            dismissButton={TextButton(onClick={confirmLogout=false}) { Text(t.of("Cancel","Annuler")) }}
        )
    }
}

@Composable
private fun PassagePanel(t:Copy,preview:Boolean,session:OperatorSession?,reader:Lf125Reader,hexIds:Boolean,onRegister:()->Unit) {
    var direction by remember { mutableStateOf("IN") }
    var inside by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf("") }
    var physicalRead by remember { mutableStateOf("") }
    Row(horizontalArrangement=Arrangement.spacedBy(12.dp)) {
        listOf("IN","OUT").forEach { option ->
            Button(onClick={direction=option;result="";physicalRead=""},modifier=Modifier.weight(1f).height(134.dp),shape=RoundedCornerShape(14.dp),colors=ButtonDefaults.buttonColors(containerColor=if(direction==option){if(option=="IN")success else accent}else slate)) {
                Column(horizontalAlignment=Alignment.CenterHorizontally) {
                    Text(if(option=="IN")"↪" else "↩",fontSize=32.sp)
                    Text(if(option=="IN")t.of("IN","ENTRÉE") else t.of("OUT","SORTIE"),fontSize=19.sp,fontWeight=FontWeight.Bold)
                }
            }
        }
    }
    Surface(shape=RoundedCornerShape(14.dp),tonalElevation=2.dp,modifier=Modifier.fillMaxWidth()) {
        Column(Modifier.padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally) {
            Text("▣",fontSize=46.sp)
            Text(t.of("Choose a direction, then start the 125 kHz reader.","Choisissez le sens, puis démarrez le lecteur 125 kHz."),textAlign=TextAlign.Center)
            if(preview && BuildConfig.DEBUG) Text(t.of("Simulated worker currently: ","Travailleur simulé : ")+(if(inside)t.of("INSIDE","À L'INTÉRIEUR") else t.of("OUTSIDE","À L'EXTÉRIEUR")),fontSize=12.sp)
        }
    }
    Lf125ReaderPanel(reader,preview,hexIds,t::of,onCard={
        result=""
        physicalRead=t.of("Physical card read for ","Carte physique lue pour ")+direction+
            t.of(" — passage API is not connected; nothing recorded."," — API des passages non connectée; rien d'enregistré.")
    })
    if(physicalRead.isNotBlank()) Text(physicalRead,fontSize=12.sp)
    if(preview && BuildConfig.DEBUG) Button(onClick={
        physicalRead=""
        val ok=(direction=="IN"&&!inside)||(direction=="OUT"&&inside)
        result=if(ok)t.of("SIMULATED — NOT RECORDED","SIMULÉ — NON ENREGISTRÉ") else t.of("WRONG DIRECTION","MAUVAIS SENS")
        if(ok)inside=direction=="IN"
    },modifier=Modifier.fillMaxWidth().height(54.dp)) { Text(t.of("Simulate RFID scan (no save)","Simuler lecture RFID (sans sauvegarde)")) }
    if(result.isNotBlank()) Text(result,color=if(result.contains("WRONG")||result.contains("MAUVAIS")) accent else success,fontWeight=FontWeight.Bold)
    OutlinedButton(onClick=onRegister,modifier=Modifier.fillMaxWidth().height(55.dp)) { Text(t.of("Register new worker","Inscrire un travailleur")) }
    if(!preview && session!=null) Text(t.of("Authenticated UI; passage API not yet connected.","Interface authentifiée; API des passages non encore connectée."),fontSize=12.sp)
}

@Composable
private fun EnrollmentPanel(t:Copy,preview:Boolean,session:OperatorSession?,reader:Lf125Reader,hexIds:Boolean,onBack:()->Unit) {
    var form by remember { mutableStateOf(WorkerForm()) }
    var status by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    Text(t.of("Register New Worker","Inscrire un travailleur"),fontSize=22.sp,fontWeight=FontWeight.Bold)
    @Composable fun input(value:String,label:String,changed:(String)->Unit) {
        OutlinedTextField(value=value,onValueChange=changed,label={Text(label)},modifier=Modifier.fillMaxWidth(),singleLine=true,enabled=!saving)
    }
    input(form.first,t.of("First name *","Prénom *")){form=form.copy(first=it)}
    input(form.last,t.of("Last name *","Nom *")){form=form.copy(last=it)}
    input(form.employer,t.of("Employer *","Employeur *")){form=form.copy(employer=it)}
    input(form.employee,t.of("Employee ID *","Numéro d'employé *")){form=form.copy(employee=it)}
    input(form.emergency,t.of("Emergency contact name *","Contact d'urgence *")){form=form.copy(emergency=it)}
    input(form.phone,t.of("Emergency contact phone *","Téléphone d'urgence *")){form=form.copy(phone=it)}
    HorizontalDivider()
    Text(t.of("Assign a new RFID card","Assigner une nouvelle carte RFID"),fontWeight=FontWeight.Bold)
    Text(t.of("Use the internal 125 kHz reader below, or tap the UID field for a USB-C HID keyboard reader. Confirm the format in Device Settings before assigning cards.",
        "Utilisez le lecteur interne 125 kHz ci-dessous ou le champ UID avec un lecteur USB-C de type clavier. Confirmez le format dans les paramètres avant l'assignation."),fontSize=12.sp)
    Lf125ReaderPanel(reader,preview,hexIds,t::of,onCard={
        if(!saving) {
            form=form.copy(uid=if(hexIds)it.hex40 else it.decimal32)
            status=t.of("Physical card ID received — not yet assigned.","Identifiant physique reçu — pas encore assigné.")
        }
    })
    input(form.uid,t.of("Card UID / scan here *","UID de la carte / lecture ici *")){form=form.copy(uid=it);status=""}
    if(preview && BuildConfig.DEBUG) OutlinedButton(onClick={form=form.copy(uid="0008471932");status=t.of("SIMULATED UID — not validated","UID SIMULÉ — non validé")},modifier=Modifier.fillMaxWidth()) {
        Text(t.of("Simulate new card scan","Simuler une nouvelle carte"))
    }
    Button(onClick={
        if(preview || session == null) {
            status=t.of("PREVIEW ONLY — no database lookup or save.","APERÇU SEULEMENT — aucune vérification ou sauvegarde.")
        } else {
            val submitted=form
            reader.stop()
            saving=true
            scope.launch {
                try {
                    val record=submitWorker(session.backendToken,submitted)
                    status=t.of("Saved worker and assigned RFID card: ","Travailleur inscrit et carte assignée : ")+record
                } catch(e:Exception) { status=e.message ?: t.of("Registration failed","Échec d'inscription") }
                finally { saving=false }
            }
        }
    },enabled=form.isComplete()&&!saving,modifier=Modifier.fillMaxWidth().height(54.dp)) {
        Text(if(preview)t.of("Preview card assignment","Aperçu de l'assignation") else t.of("Save worker and card","Enregistrer travailleur et carte"))
    }
    if(status.isNotEmpty()) Text(status,color=accent,fontSize=13.sp)
    Text(t.of("Central database must reject duplicate UIDs and save worker + card atomically. In debug preview no records are saved.","La base centrale doit rejeter les UID en double et enregistrer travailleur et carte ensemble. En aperçu, aucune sauvegarde."),fontSize=12.sp)
    OutlinedButton(onClick=onBack,modifier=Modifier.fillMaxWidth()) { Text(t.of("Back to scan","Retour à la lecture")) }
}

private suspend fun exchangeToken(idToken:String,pdaName:String,asset:String):OperatorSession = withContext(Dispatchers.IO) {
    val url=URL(BuildConfig.API_BASE_URL+"/api/pda/auth/google")
    val connection=(url.openConnection() as HttpURLConnection)
    try {
        connection.requestMethod="POST"
        connection.connectTimeout=10000
        connection.readTimeout=10000
        connection.setRequestProperty("Content-Type","application/json")
        connection.doOutput=true
        val body=JSONObject().put("idToken",idToken).put("pdaName",pdaName).put("assetNumber",asset)
        connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        val code=connection.responseCode
        if(code !in 200..299) throw IllegalStateException("GateKeeper authorization refused (HTTP $code). Check approved operator access and server configuration.")
        val response=connection.inputStream.bufferedReader().use{it.readText()}
        val data=JSONObject(response)
        val token=data.optString("sessionToken")
        if(token.isBlank()) throw IllegalStateException("GateKeeper backend returned no session token")
        OperatorSession(data.optString("operatorName","Operator"),token)
    } finally { connection.disconnect() }
}

// Production requires this HTTPS endpoint in Replit; unknown cards must be rejected
// by server conflict response 409. Do NOT depend on local deduplication.
private suspend fun submitWorker(sessionToken:String,worker:WorkerForm):String = withContext(Dispatchers.IO) {
    if(BuildConfig.API_BASE_URL.isBlank()) throw IllegalStateException("GateKeeper API URL is not configured")
    val conn=(URL(BuildConfig.API_BASE_URL+"/api/pda/workers/enroll").openConnection() as HttpURLConnection)
    try {
        conn.requestMethod="POST"
        conn.connectTimeout=10000
        conn.readTimeout=10000
        conn.setRequestProperty("Authorization","Bearer "+sessionToken)
        conn.setRequestProperty("Content-Type","application/json")
        conn.doOutput=true
        val body=JSONObject()
            .put("firstName",worker.first.trim()).put("lastName",worker.last.trim())
            .put("employer",worker.employer.trim()).put("employeeId",worker.employee.trim())
            .put("emergencyContactName",worker.emergency.trim()).put("emergencyContactPhone",worker.phone.trim())
            .put("cardUidRaw",worker.uid.trim())
        conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        val response=conn.responseCode
        if(response==409) throw IllegalStateException("Card UID already assigned or worker already exists (HTTP 409)")
        if(response !in 200..299) throw IllegalStateException("Registration not saved (HTTP $response)")
        JSONObject(conn.inputStream.bufferedReader().use{it.readText()}).optString("workerId","saved")
    } finally { conn.disconnect() }
}
