package com.thingsfactory.builduprfid

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.content.Context
import android.widget.*
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors

/** USB keystroke HID reader: scan field must have focus; configure reader Enter suffix. */
class MainActivity : Activity() {
    private val work = Executors.newSingleThreadExecutor()
    private lateinit var cardField: EditText
    private lateinit var status: TextView
    private lateinit var urlField: EditText
    private lateinit var tokenField: EditText
    private lateinit var readerField: EditText
    private lateinit var buildingField: EditText
    private val prefs by lazy { getSharedPreferences("rfid_settings", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(28, 28, 28, 28)
            setBackgroundColor(Color.WHITE)
        }
        val title = TextView(this).apply { text = "BuildUp! GateKeeper Scanner"; textSize = 24f; setTextColor(Color.BLACK) }
        root.addView(title)
        urlField = field(root, "Replit HTTPS URL", prefs.getString("url", "") ?: "")
        tokenField = field(root, "Device bearer token", prefs.getString("token", "") ?: "")
        tokenField.inputType = 129 // password
        readerField = field(root, "Reader ID", prefs.getString("reader", "NANO-001") ?: "NANO-001")
        buildingField = field(root, "Building ID", prefs.getString("building", "BUILDING-001") ?: "BUILDING-001")
        val save = Button(this).apply { text = "Save settings"; setOnClickListener { saveSettings() } }
        root.addView(save)
        status = TextView(this).apply { text = "Ready: tap Scan field, then present a card"; textSize = 16f; setTextColor(Color.DKGRAY) }
        root.addView(status)
        cardField = field(root, "RFID scan (reader types here)", "")
        cardField.isSingleLine = true
        cardField.imeOptions = EditorInfo.IME_ACTION_DONE
        cardField.setOnEditorActionListener { _, actionId, event ->
            if (actionId == EditorInfo.IME_ACTION_DONE || event?.keyCode == android.view.KeyEvent.KEYCODE_ENTER) {
                scan(); true
            } else false
        }
        root.addView(Button(this).apply { text = "Submit scanned card"; setOnClickListener { scan() } })
        root.addView(Button(this).apply { text = "Retry offline queue"; setOnClickListener { flush() } })
        setContentView(ScrollView(this).apply { addView(root) })
        focusScanner()
        flush()
    }

    private fun field(root: LinearLayout, hintText: String, initial: String): EditText =
        EditText(this).apply {
            hint = hintText
            setText(initial)
            setTextColor(Color.BLACK)
            setSingleLine(true)
            root.addView(this)
        }

    private fun saveSettings() {
        prefs.edit().putString("url", urlField.text.toString().trim().trimEnd('/'))
            .putString("token", tokenField.text.toString().trim())
            .putString("reader", readerField.text.toString().trim())
            .putString("building", buildingField.text.toString().trim()).apply()
        status.text = "Settings saved locally; keep your device protected"
        focusScanner()
        flush()
    }

    private fun focusScanner() {
        cardField.requestFocus()
        (getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager)
            .hideSoftInputFromWindow(cardField.windowToken, 0)
    }

    private fun scan() {
        val card = cardField.text.toString().trim()
        cardField.setText("")
        focusScanner()
        if (!Regex("^[A-Za-z0-9:_-]{1,128}$").matches(card)) {
            status.text = "Invalid or empty card identifier"
            return
        }
        val reader = readerField.text.toString().trim()
        val building = buildingField.text.toString().trim()
        if (!Regex("^[A-Za-z0-9._:-]{1,64}$").matches(reader) ||
            !Regex("^[A-Za-z0-9._:-]{1,64}$").matches(building)) {
            status.text = "Set valid Reader ID and Building ID"
            return
        }
        saveSettings()
        val event = JSONObject().put("eventId", UUID.randomUUID().toString())
            .put("cardId", card).put("readerId", reader).put("buildingId", building)
        synchronized(this) {
            val queue = JSONArray(prefs.getString("queue", "[]"))
            queue.put(event)
            prefs.edit().putString("queue", queue.toString()).commit()
        }
        status.text = "Card $card queued for upload"
        flush()
    }

    private fun flush() {
        val base = prefs.getString("url", "")?.trim().orEmpty()
        val token = prefs.getString("token", "")?.trim().orEmpty()
        if (!base.startsWith("https://") || token.isEmpty()) {
            status.text = "Set HTTPS Replit URL and device token"
            return
        }
        work.execute {
            // Serialize queue writes with worker; UI only adds when submitting a scan.
            while (true) {
                val event = synchronized(this) {
                    val queue = JSONArray(prefs.getString("queue", "[]"))
                    if (queue.length() == 0) null else queue.getJSONObject(0)
                } ?: break
                try {
                    val connection = URL("$base/api/v1/rfid/scans").openConnection() as HttpURLConnection
                    connection.requestMethod = "POST"
                    connection.connectTimeout = 10000
                    connection.readTimeout = 10000
                    connection.setRequestProperty("Authorization", "Bearer $token")
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.doOutput = true
                    connection.outputStream.use { it.write(event.toString().toByteArray(Charsets.UTF_8)) }
                    val code = connection.responseCode
                    connection.disconnect()
                    if (code !in 200..299) {
                        runOnUiThread { status.text = "Upload failed (HTTP $code); event remains queued" }
                        break
                    }
                    synchronized(this) {
                        val queue = JSONArray(prefs.getString("queue", "[]"))
                        val next = JSONArray()
                        for (i in 0 until queue.length()) {
                            if (queue.getJSONObject(i).getString("eventId") != event.getString("eventId")) next.put(queue.getJSONObject(i))
                        }
                        prefs.edit().putString("queue", next.toString()).commit()
                    }
                    runOnUiThread { status.text = "Uploaded card: ${event.getString("cardId")}" }
                } catch (e: Exception) {
                    runOnUiThread { status.text = "Offline; scans queued. Retry when connected." }
                    break
                }
            }
        }
    }
    override fun onDestroy() { super.onDestroy(); work.shutdown() }
}
