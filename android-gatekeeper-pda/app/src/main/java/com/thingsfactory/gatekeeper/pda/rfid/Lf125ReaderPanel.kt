package com.thingsfactory.gatekeeper.pda.rfid

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.thingsfactory.gatekeeper.pda.BuildConfig

@Composable
internal fun Lf125ReaderPanel(
    reader: Lf125Reader,
    diagnostic: Boolean,
    hexIds: Boolean,
    translate: (String, String) -> String,
    onCard: (Lf125FrameDecoder.Tag) -> Unit
) {
    var state by remember { mutableStateOf(Lf125Reader.State.STOPPED) }
    var lastCard by remember { mutableStateOf<Lf125FrameDecoder.Tag?>(null) }
    val currentOnCard by rememberUpdatedState(onCard)
    val reading = state == Lf125Reader.State.OPENING || state == Lf125Reader.State.READING
    val enabled = BuildConfig.LF125_HARDWARE_ENABLED
    DisposableEffect(reader) {
        onDispose { reader.stop() }
    }
    OutlinedCard(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(translate("125 kHz RFID reader", "Lecteur RFID 125 kHz"), fontWeight = FontWeight.Bold)
            Text(if(hexIds) translate("ID format: full 40-bit HEX", "Format : HEX 40 bits")
                else translate("ID format: 10-digit decimal (lower 32 bits)", "Format : décimal 10 chiffres (32 bits bas)"),
                style = MaterialTheme.typography.labelSmall)
            if (diagnostic) Text(
                translate("DEBUG HARDWARE DIAGNOSTIC — no authentication, passage or database save.",
                    "DIAGNOSTIC MATÉRIEL — aucune authentification, aucun passage ni sauvegarde."),
                style = MaterialTheme.typography.labelSmall
            )
            val status = when (state) {
                Lf125Reader.State.STOPPED -> translate("Stopped — manual start required.", "Arrêté — démarrage manuel requis.")
                Lf125Reader.State.OPENING -> translate("Opening supplier reader…", "Ouverture du lecteur…")
                Lf125Reader.State.READING -> translate("Reading — present a 125 kHz card.", "Lecture — présentez une carte 125 kHz.")
                Lf125Reader.State.LIBRARY_UNAVAILABLE -> translate("Native reader library unavailable or incompatible. Use pdaDebug on the supplier's ARM64 PDA.",
                    "Bibliothèque native absente ou incompatible. Utilisez pdaDebug sur le PDA ARM64 du fournisseur.")
                Lf125Reader.State.OPEN_FAILED -> translate("Reader could not open. Confirm COM13, RFID power access and device firmware with the supplier.",
                    "Ouverture impossible. Confirmez COM13, l'accès à l'alimentation RFID et le micrologiciel avec le fournisseur.")
                Lf125Reader.State.READ_FAILED -> translate("Reader I/O failed. Stop and check the device before retrying.",
                    "Échec de lecture. Arrêtez et vérifiez l'appareil avant de réessayer.")
                Lf125Reader.State.CLOSE_FAILED -> translate("Reader shutdown failed. Check the PDA before restarting the reader.",
                    "Échec d'arrêt du lecteur. Vérifiez le PDA avant de relancer la lecture.")
            }
            Text(status, style = MaterialTheme.typography.bodySmall)
            if (!enabled) Text(
                translate("UI-only build: choose the pdaDebug build variant for physical reader tests.",
                    "Version UI seulement : choisissez pdaDebug pour les essais du lecteur physique."),
                style = MaterialTheme.typography.bodySmall
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(enabled = enabled && !reading, onClick = {
                    lastCard = null
                    reader.start(object : Lf125Reader.Listener {
                        override fun onState(value: Lf125Reader.State) { state = value }
                        override fun onTag(tag: Lf125FrameDecoder.Tag) {
                            lastCard = tag
                            currentOnCard(tag)
                        }
                    })
                }) { Text(translate("Start reader", "Démarrer")) }
                OutlinedButton(enabled = reading, onClick = { reader.stop() }) {
                    Text(translate("Stop", "Arrêter"))
                }
            }
            lastCard?.let { tag ->
                Text(translate("PHYSICAL READ • card ID: ", "LECTURE PHYSIQUE • carte : ") +
                    if(hexIds) tag.hex40 else tag.decimal32)
                Text(if(hexIds) "DEC32: ${tag.decimal32}" else "HEX40: ${tag.hex40}",
                    style = MaterialTheme.typography.labelSmall)
                Text(translate("Reader data only — card assignment and passage are not verified.",
                    "Lecture seulement — assignation et passage non vérifiés."), style = MaterialTheme.typography.labelSmall)
            }
        }
    }
}
