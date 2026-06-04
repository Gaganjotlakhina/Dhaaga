import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView } from "react-native";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import AsyncStorage from "@react-native-async-storage/async-storage";

const TASK = "dhaaga-bg-location";
const ROLES = {
  toronto: { who: "You", place: "Toronto", tz: "America/Toronto" },
  india: { who: "Ma", place: "Sri Ganganagar", tz: "Asia/Kolkata" },
};
const other = (r) => (r === "toronto" ? "india" : "toronto");

// ---- background task: runs even when the app is closed ----
TaskManager.defineTask(TASK, async ({ data, error }) => {
  if (error || !data) return;
  const loc = data.locations?.[0];
  if (!loc) return;
  try {
    const cfg = JSON.parse((await AsyncStorage.getItem("dh_cfg")) || "null");
    if (!cfg) return;
    await fetch(cfg.url + "/api/location", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: cfg.code, role: cfg.role, lat: loc.coords.latitude, lon: loc.coords.longitude, ts: Date.now() }),
    });
  } catch (e) {}
});

export default function App() {
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [role, setRole] = useState("toronto");
  const [tracking, setTracking] = useState(false);
  const [partner, setPartner] = useState(null);
  const [clock, setClock] = useState({ me: "", them: "" });

  useEffect(() => {
    (async () => {
      const c = JSON.parse((await AsyncStorage.getItem("dh_cfg")) || "null");
      if (c) { setUrl(c.url); setCode(c.code); setRole(c.role); }
      setTracking(await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false));
    })();
  }, []);

  // live clocks
  useEffect(() => {
    const tick = () => {
      const fmt = (tz) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date());
      setClock({ me: fmt(ROLES[role].tz), them: fmt(ROLES[other(role)].tz) });
    };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [role]);

  // poll partner location
  useEffect(() => {
    if (!tracking || !url) return;
    const poll = async () => {
      try {
        const r = await fetch(`${url}/api/state?code=${encodeURIComponent(code)}&role=${role}`);
        const s = await r.json(); if (s.partnerLocation) setPartner(s.partnerLocation);
      } catch (e) {}
    };
    poll(); const t = setInterval(poll, 8000); return () => clearInterval(t);
  }, [tracking, url, code, role]);

  const startTracking = async () => {
    if (!url || code.length < 3) return Alert.alert("Add your server URL and a shared code first.");
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== "granted") return Alert.alert("Location permission is needed.");
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== "granted") Alert.alert("Tip", "For 24/7 tracking, set location to \u201CAllow all the time\u201D in settings.");
    await AsyncStorage.setItem("dh_cfg", JSON.stringify({ url: url.replace(/\/$/, ""), code: code.toUpperCase(), role }));
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 60000,        // ~every minute
      distanceInterval: 50,       // or every 50m
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Dhaaga is keeping you connected \uD83D\uDC9B",
        notificationBody: "Sharing your location with " + ROLES[other(role)].who,
      },
    });
    setTracking(true);
  };

  const stopTracking = async () => {
    if (await TaskManager.isTaskRegisteredAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
    setTracking(false);
  };

  const buzz = async (kind, body) => {
    try {
      await fetch(url.replace(/\/$/, "") + "/api/buzz", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.toUpperCase(), from: role, kind, body }),
      });
    } catch (e) { Alert.alert("Could not reach server."); }
  };

  return (
    <ScrollView contentContainerStyle={s.wrap}>
      <Text style={s.title}>\u0927\u093E\u0917\u093E</Text>
      <Text style={s.sub}>Dhaaga \u00B7 always-on connection</Text>

      {!tracking ? (
        <>
          <Text style={s.label}>Your server URL</Text>
          <TextInput style={s.input} value={url} onChangeText={setUrl} placeholder="https://your-app.onrender.com" placeholderTextColor="#9b91b5" autoCapitalize="none" />
          <Text style={s.label}>Shared secret code</Text>
          <TextInput style={s.input} value={code} onChangeText={setCode} placeholder="MA-TORONTO-7421" placeholderTextColor="#9b91b5" autoCapitalize="characters" />
          <Text style={s.label}>Who is on this phone?</Text>
          <View style={s.row}>
            {Object.entries(ROLES).map(([r, v]) => (
              <TouchableOpacity key={r} onPress={() => setRole(r)} style={[s.role, role === r && s.roleOn]}>
                <Text style={s.roleWho}>{v.who}</Text><Text style={s.rolePlace}>{v.place}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={s.cta} onPress={startTracking}><Text style={s.ctaTxt}>Start 24/7 connection</Text></TouchableOpacity>
        </>
      ) : (
        <>
          <View style={s.skies}>
            <View style={s.sky}><Text style={s.skyWho}>{ROLES[role].who}</Text><Text style={s.time}>{clock.me}</Text></View>
            <View style={s.sky}><Text style={s.skyWho}>{ROLES[other(role)].who}</Text><Text style={s.time}>{clock.them}</Text></View>
          </View>
          <Text style={s.partner}>
            {partner ? `${ROLES[other(role)].who} last seen ${Math.max(0, Math.round((Date.now() - partner.ts) / 60000))}m ago` : `waiting for ${ROLES[other(role)].who}\u2026`}
          </Text>
          <TouchableOpacity style={s.buzz} onPress={() => buzz("buzz", ROLES[role].who + " sent a heartbeat \uD83D\uDC93")}>
            <Text style={{ fontSize: 34 }}>\uD83D\uDC93</Text><Text style={s.buzzTxt}>BUZZ</Text>
          </TouchableOpacity>
          <View style={s.row}>
            <TouchableOpacity style={s.ping} onPress={() => buzz("ping", ROLES[role].who + " misses you \uD83D\uDC9B")}><Text style={s.pingTxt}>\uD83D\uDC9B Miss you</Text></TouchableOpacity>
            <TouchableOpacity style={s.ping} onPress={() => buzz("ping", ROLES[role].who + " reached home safe \u2705")}><Text style={s.pingTxt}>\u2705 Reached safe</Text></TouchableOpacity>
          </View>
          <TouchableOpacity style={s.stop} onPress={stopTracking}><Text style={s.stopTxt}>Stop sharing</Text></TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: "#0d0b1f", flexGrow: 1, padding: 24, paddingTop: 70 },
  title: { color: "#f4ece2", fontSize: 40, textAlign: "center", fontWeight: "600" },
  sub: { color: "#9b91b5", textAlign: "center", marginBottom: 26 },
  label: { color: "#cfc6e6", fontSize: 13, marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: "rgba(255,255,255,.06)", borderRadius: 14, padding: 14, color: "#fff", fontSize: 16, borderWidth: 1, borderColor: "rgba(255,255,255,.15)" },
  row: { flexDirection: "row", gap: 10, marginTop: 8 },
  role: { flex: 1, padding: 16, borderRadius: 14, backgroundColor: "rgba(255,255,255,.05)", borderWidth: 1, borderColor: "rgba(255,255,255,.15)", alignItems: "center" },
  roleOn: { borderColor: "#ff8a6b", backgroundColor: "rgba(255,138,107,.18)" },
  roleWho: { color: "#fff", fontWeight: "700", fontSize: 16 },
  rolePlace: { color: "#9b91b5", fontSize: 12 },
  cta: { backgroundColor: "#e8455f", borderRadius: 14, padding: 16, marginTop: 28, alignItems: "center" },
  ctaTxt: { color: "#fff", fontWeight: "700", fontSize: 16 },
  skies: { flexDirection: "row", gap: 12, marginBottom: 16 },
  sky: { flex: 1, backgroundColor: "rgba(255,255,255,.06)", borderRadius: 18, padding: 16, alignItems: "center" },
  skyWho: { color: "#cfc6e6", fontWeight: "700" },
  time: { color: "#f4ece2", fontSize: 30, fontWeight: "600", marginTop: 4 },
  partner: { color: "#9b91b5", textAlign: "center", marginBottom: 20 },
  buzz: { alignSelf: "center", width: 120, height: 120, borderRadius: 60, backgroundColor: "#e8455f", alignItems: "center", justifyContent: "center", marginBottom: 18 },
  buzzTxt: { color: "#fff", fontWeight: "700", marginTop: 2 },
  ping: { flex: 1, backgroundColor: "rgba(255,255,255,.06)", borderRadius: 13, padding: 14, alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,.1)" },
  pingTxt: { color: "#f4ece2", fontSize: 14 },
  stop: { marginTop: 30, alignItems: "center" },
  stopTxt: { color: "#9b91b5", textDecorationLine: "underline" },
});
