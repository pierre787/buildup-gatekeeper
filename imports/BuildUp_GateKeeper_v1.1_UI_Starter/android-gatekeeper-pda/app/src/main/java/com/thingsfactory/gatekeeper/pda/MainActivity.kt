package com.thingsfactory.gatekeeper.pda

import android.os.Bundle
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val charcoal=Color(0xFF202124)
private val red=Color(0xFFFF0012)
private val green=Color(0xFF168A50)
private val white=Color.White
private val gray=Color(0xFF35373A)
private val strings=mapOf(
 "en" to mapOf("online" to "Wi-Fi required", "choose" to "SELECT PASSAGE DIRECTION", "in" to "IN", "out" to "OUT", "entry" to "ENTRY", "exit" to "EXIT", "ready" to "Ready to scan RFID card", "worker" to "Worker currently", "inside" to "INSIDE", "outside" to "OUTSIDE", "scan" to "Simulate RFID Scan", "registered" to "PASSAGE PREVIEW", "wrong" to "WRONG DIRECTION", "register" to "Register new worker", "first" to "First name", "last" to "Last name", "employer" to "Employer", "id" to "Employee ID", "emergency" to "Emergency contact", "phone" to "Emergency phone", "card" to "RFID card ID", "save" to "Preview registration", "back" to "Back to scan", "notice" to "UI demo only — no scan, login, network call or data saved"),
 "fr" to mapOf("online" to "Wi-Fi requis", "choose" to "CHOISIR LE SENS DU PASSAGE", "in" to "ENTRÉE", "out" to "SORTIE", "entry" to "ENTRÉE", "exit" to "SORTIE", "ready" to "Prêt à lire la carte RFID", "worker" to "Travailleur actuellement", "inside" to "À L’INTÉRIEUR", "outside" to "À L’EXTÉRIEUR", "scan" to "Simuler une lecture RFID", "registered" to "APERÇU DU PASSAGE", "wrong" to "MAUVAIS SENS", "register" to "Inscrire un travailleur", "first" to "Prénom", "last" to "Nom", "employer" to "Employeur", "id" to "No d’employé", "emergency" to "Contact d’urgence", "phone" to "Téléphone d’urgence", "card" to "No de carte RFID", "save" to "Aperçu de l’inscription", "back" to "Retour à la lecture", "notice" to "Démo seulement — aucune lecture, connexion ou sauvegarde"))

class MainActivity:ComponentActivity(){override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState);setContent{GatekeeperScreen()}}}

@Composable private fun GatekeeperScreen(){
 var lang by remember { mutableStateOf("en") }; val t=strings[lang]!!
 var mode by remember { mutableStateOf("IN") }; var inside by remember { mutableStateOf(false) }
 var enrollment by remember { mutableStateOf(false) };var result by remember { mutableStateOf("") }
 val fields=remember { mutableStateMapOf<String,String>() }
 MaterialTheme(colorScheme=darkColorScheme(primary=red,background=charcoal,surface=gray,onSurface=white)) {
 Column(Modifier.fillMaxSize().background(charcoal).verticalScroll(rememberScrollState()).padding(16.dp),verticalArrangement=Arrangement.spacedBy(16.dp)) {
 Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){Column { Text("BuildUp!",fontSize=30.sp,fontWeight=FontWeight.Bold,color=white);Text("GATEKEEPER PDA",fontSize=12.sp,letterSpacing=2.sp) };Row(verticalAlignment=Alignment.CenterVertically){TextButton(onClick={lang="fr"}){Text("FR",color=if(lang=="fr")red else white)};TextButton(onClick={lang="en"}){Text("EN",color=if(lang=="en")red else white)}} }
 Text(t["online"]!!,fontSize=12.sp,color=Color.LightGray)
 if(!enrollment){
 Text(t["choose"]!!,fontWeight=FontWeight.Bold)
 Row(horizontalArrangement=Arrangement.spacedBy(12.dp)){ listOf("IN","OUT").forEach{option->Button(onClick={mode=option;result=""},modifier=Modifier.weight(1f).height(140.dp),shape=RoundedCornerShape(14.dp),colors=ButtonDefaults.buttonColors(containerColor=if(mode==option){if(option=="IN")green else red}else gray)){Column(horizontalAlignment=Alignment.CenterHorizontally){Text(if(option=="IN")"↪" else "↩",fontSize=36.sp);Text(t[option.lowercase()]!!,fontSize=22.sp,fontWeight=FontWeight.Bold)}}} }
 Column(Modifier.fillMaxWidth().background(gray,RoundedCornerShape(14.dp)).padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){Text("▣",fontSize=54.sp);Text(t["ready"]!!,fontSize=19.sp,fontWeight=FontWeight.Bold,textAlign=TextAlign.Center);Spacer(Modifier.height(8.dp));Text("${t["worker"]}: ${if(inside)t["inside"] else t["outside"]}",fontSize=13.sp)}
 Button(onClick={val valid=(mode=="IN"&&!inside)||(mode=="OUT"&&inside);result=if(valid)t["registered"]!! else t["wrong"]!!;if(valid)inside=mode=="IN"},modifier=Modifier.fillMaxWidth().height(62.dp)){Text(t["scan"]!!)}
 if(result.isNotBlank())Text(result,fontSize=20.sp,fontWeight=FontWeight.Bold,color=if(result==t["wrong"])red else Color(0xFF4ADE80))
 OutlinedButton(onClick={enrollment=true;result=""},modifier=Modifier.fillMaxWidth().height(56.dp)){Text(t["register"]!!,color=white)}
 }else{
 Text(t["register"]!!,fontSize=24.sp,fontWeight=FontWeight.Bold)
 listOf("first","last","employer","id","emergency","phone","card").forEach{k->OutlinedTextField(value=fields[k]?:"",onValueChange={fields[k]=it},label={Text(t[k]!!)},singleLine=true,modifier=Modifier.fillMaxWidth())}
 Button(onClick={result=t["registered"]!!},enabled=listOf("first","last","employer","id","emergency","phone","card").all{!fields[it].isNullOrBlank()},modifier=Modifier.fillMaxWidth().height(55.dp)){Text(t["save"]!!)}
 if(result.isNotBlank())Text(result)
 OutlinedButton(onClick={enrollment=false;result=""},modifier=Modifier.fillMaxWidth()){Text(t["back"]!!,color=white)}
 }
 Text(t["notice"]!!,fontSize=11.sp,color=Color.LightGray,textAlign=TextAlign.Center,modifier=Modifier.fillMaxWidth())
 }
 }
}
