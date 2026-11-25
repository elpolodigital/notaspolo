package com.CAMBIA.ESTE;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.NotificationListenerService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Vigía de audio de Notas Polo.
 *
 * SOLO OBSERVA: nunca pide el foco de audio, nunca pausa, silencia ni cierra nada de otras apps.
 * Usa el permiso «Acceso a notificaciones» únicamente porque Android exige ese permiso para poder ver
 * qué reproductores de medios están activos (MediaSessionManager). Este servicio NO sobrescribe
 * onNotificationPosted, así que no lee ni guarda el contenido de ninguna notificación.
 *
 * Privacidad: lo que suena y es de confianza solo se CUENTA (número); no se guarda qué apps usas.
 * Solo los avisos (fuentes inusuales) se anotan en un historial local de 50 como máximo.
 * Nada sale del teléfono.
 */
public class PoloAudioListener extends NotificationListenerService {
    static final String PREFS = "polo_audio";
    static final String CANAL = "polo-vigia-audio-v1";
    static final long REPETIR_MS = 10 * 60 * 1000L; // misma app: no se vuelve a avisar antes de 10 min
    static final long ANONIMO_MS = 20 * 1000L;      // audio sin reproductor: debe durar 20 s para avisar
    static final int MAX_HISTORIAL = 50;

    /** La clase del plugin se registra aquí para enterarse en vivo (solo con la app abierta). */
    public interface Oyente { void alAlerta(JSONObject alerta); }
    public static volatile Oyente oyente;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable tarea = () -> revisar();
    private final List<MediaController> vigiladas = new ArrayList<>();
    private final Map<String, Long> ultimaAlerta = new HashMap<>();

    private MediaSessionManager msm;
    private AudioManager am;
    private ComponentName yo;
    private SharedPreferences prefs;
    private SharedPreferences.OnSharedPreferenceChangeListener prefsOyente;
    private AudioManager.AudioPlaybackCallback alCambiarAudio;
    private boolean vigilando = false;
    private long anonimoDesde = 0;
    private boolean anonimoAvisado = false;
    private int ultTotal = -1, ultConfiables = -1;

    private final MediaSessionManager.OnActiveSessionsChangedListener alCambiarSesiones =
        new MediaSessionManager.OnActiveSessionsChangedListener() {
            @Override public void onActiveSessionsChanged(List<MediaController> controladores) {
                suscribir(controladores);
                programar(300);
            }
        };

    private final MediaController.Callback alCambiarEstado = new MediaController.Callback() {
        @Override public void onPlaybackStateChanged(PlaybackState estado) { programar(800); }
    };

    @Override public void onListenerConnected() { iniciar(); }

    @Override public void onListenerDisconnected() {
        detener();
        // Android 7+: pide que el sistema vuelva a conectar este servicio si se cayó
        try { if (Build.VERSION.SDK_INT >= 24) requestRebind(new ComponentName(this, PoloAudioListener.class)); }
        catch (Exception e) { /* sin permiso: no pasa nada */ }
    }

    @Override public void onDestroy() { detener(); super.onDestroy(); }

    // ---------------------------------------------------------------- arranque / parada
    private void iniciar() {
        if (vigilando) return;
        try {
            msm = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            yo = new ComponentName(this, PoloAudioListener.class);
            prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
            prefsOyente = (sp, clave) -> { if ("config".equals(clave)) programar(300); };
            prefs.registerOnSharedPreferenceChangeListener(prefsOyente);

            msm.addOnActiveSessionsChangedListener(alCambiarSesiones, yo, main);
            suscribir(msm.getActiveSessions(yo));
            if (Build.VERSION.SDK_INT >= 26) {
                alCambiarAudio = new AudioManager.AudioPlaybackCallback() {
                    @Override public void onPlaybackConfigChanged(List<AudioPlaybackConfiguration> configs) { programar(800); }
                };
                am.registerAudioPlaybackCallback(alCambiarAudio, main);
            }
            vigilando = true;
            programar(500);
        } catch (SecurityException e) {
            vigilando = false; // sin «Acceso a notificaciones» concedido
        }
    }

    private void detener() {
        main.removeCallbacksAndMessages(null);
        try { if (msm != null) msm.removeOnActiveSessionsChangedListener(alCambiarSesiones); } catch (Exception e) { }
        try { if (am != null && alCambiarAudio != null && Build.VERSION.SDK_INT >= 26) am.unregisterAudioPlaybackCallback(alCambiarAudio); } catch (Exception e) { }
        try { if (prefs != null && prefsOyente != null) prefs.unregisterOnSharedPreferenceChangeListener(prefsOyente); } catch (Exception e) { }
        suscribir(null);
        vigilando = false;
    }

    private void suscribir(List<MediaController> nuevos) {
        for (MediaController c : vigiladas) {
            try { c.unregisterCallback(alCambiarEstado); } catch (Exception e) { }
        }
        vigiladas.clear();
        if (nuevos == null) return;
        for (MediaController c : nuevos) {
            try { c.registerCallback(alCambiarEstado, main); vigiladas.add(c); } catch (Exception e) { }
        }
    }

    private void programar(long ms) {
        main.removeCallbacks(tarea);
        main.postDelayed(tarea, ms);
    }

    // ---------------------------------------------------------------- revisión
    private void revisar() {
        if (!vigilando) return;
        JSONObject cfg = config();
        long ahora = System.currentTimeMillis();

        if (!cfg.optBoolean("activo", false)) { // el vigía está apagado desde la app: no se mira nada
            anonimoDesde = 0; anonimoAvisado = false; ultimaAlerta.clear();
            resumen(0, 0, ahora);
            return;
        }

        List<MediaController> sesiones;
        try { sesiones = msm.getActiveSessions(yo); } catch (SecurityException e) { return; }

        Set<String> suenan = new HashSet<>();
        int confiables = 0;
        if (sesiones != null) {
            for (MediaController c : sesiones) {
                PlaybackState estado = c.getPlaybackState();
                String pkg = c.getPackageName();
                if (pkg == null || estado == null || estado.getState() != PlaybackState.STATE_PLAYING) continue;
                if (!suenan.add(pkg)) continue; // una app con varias sesiones cuenta una vez
                String[] v = veredicto(pkg, cfg); // { nivel, motivo, nombre }
                if (PoloAudioReglas.OK.equals(v[0])) confiables++;
                else avisar(pkg, v[2], v[0], v[1], ahora);
            }
        }
        ultimaAlerta.keySet().retainAll(suenan); // si dejó de sonar, la próxima vez vuelve a avisar

        // Experimental (apagado por defecto): suena algo de tipo «medios» pero ningún reproductor lo explica
        int anonimos = 0;
        if (cfg.optBoolean("anonimos", false) && suenan.isEmpty() && Build.VERSION.SDK_INT >= 26) {
            try {
                for (AudioPlaybackConfiguration c : am.getActivePlaybackConfigurations()) {
                    int uso = c.getAudioAttributes().getUsage();
                    if (uso == AudioAttributes.USAGE_MEDIA || uso == AudioAttributes.USAGE_UNKNOWN) anonimos++;
                }
            } catch (Exception e) { anonimos = 0; }
        }
        if (anonimos > 0) {
            if (anonimoDesde == 0) anonimoDesde = ahora;
            long pasado = ahora - anonimoDesde;
            if (!anonimoAvisado) {
                if (pasado >= ANONIMO_MS) {
                    anonimoAvisado = true;
                    emitir("", "Audio sin identificar", PoloAudioReglas.AVISO,
                        "Está sonando audio que ningún reproductor reconocido explica. Puede ser un juego, una web o un sonido de esta misma app; si no esperabas nada, revisa qué está abierto.", ahora);
                } else {
                    programar(ANONIMO_MS - pasado + 500); // vuelve a mirar cuando se cumplan los 20 s
                }
            }
        } else {
            anonimoDesde = 0;
            anonimoAvisado = false;
        }
        resumen(suenan.size(), confiables, ahora);
    }

    /** { nivel, motivo, nombre } de una app que está sonando. */
    private String[] veredicto(String pkg, JSONObject cfg) {
        PackageManager pm = getPackageManager();
        ApplicationInfo ai = null;
        String nombre = pkg;
        try {
            ai = pm.getApplicationInfo(pkg, 0);
            nombre = String.valueOf(pm.getApplicationLabel(ai));
        } catch (PackageManager.NameNotFoundException e) { /* paquete no visible */ }

        boolean sistema = ai != null && (ai.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0;
        boolean deTienda = ai != null && contiene(cfg.optJSONArray("tiendas"), instalador(pm, pkg));
        String[] r = PoloAudioReglas.evaluar(
            pkg.equals(getPackageName()),
            contiene(cfg.optJSONArray("aprobadas"), pkg),
            ai != null,
            sistema,
            deTienda,
            contiene(cfg.optJSONArray("conocidas"), pkg));
        return new String[] { r[0], r[1], nombre };
    }

    private String instalador(PackageManager pm, String pkg) {
        try {
            if (Build.VERSION.SDK_INT >= 30) return pm.getInstallSourceInfo(pkg).getInstallingPackageName();
            return pm.getInstallerPackageName(pkg);
        } catch (Exception e) {
            return null;
        }
    }

    private static boolean contiene(JSONArray lista, String valor) {
        if (lista == null || valor == null) return false;
        for (int i = 0; i < lista.length(); i++) if (valor.equals(lista.optString(i))) return true;
        return false;
    }

    private JSONObject config() {
        try { return new JSONObject(getSharedPreferences(PREFS, MODE_PRIVATE).getString("config", "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    // ---------------------------------------------------------------- avisos
    private void avisar(String pkg, String nombre, String nivel, String motivo, long ahora) {
        Long antes = ultimaAlerta.get(pkg);
        if (antes != null && ahora - antes < REPETIR_MS) return;
        ultimaAlerta.put(pkg, ahora);
        emitir(pkg, nombre, nivel, motivo, ahora);
    }

    private void emitir(String pkg, String nombre, String nivel, String motivo, long ahora) {
        JSONObject a = new JSONObject();
        try {
            a.put("t", ahora);
            a.put("paquete", pkg);
            a.put("nombre", nombre);
            a.put("nivel", nivel);
            a.put("motivo", motivo);
        } catch (Exception e) { return; }
        guardarHistorial(a);
        notificar(pkg, nombre, nivel, motivo);
        Oyente o = oyente;
        if (o != null) { try { o.alAlerta(a); } catch (Exception e) { /* la página no está lista */ } }
    }

    private void guardarHistorial(JSONObject nuevo) {
        try {
            SharedPreferences sp = getSharedPreferences(PREFS, MODE_PRIVATE);
            JSONArray viejo = new JSONArray(sp.getString("historial", "[]"));
            JSONArray lista = new JSONArray();
            lista.put(nuevo);
            for (int i = 0; i < viejo.length() && lista.length() < MAX_HISTORIAL; i++) lista.put(viejo.get(i));
            sp.edit().putString("historial", lista.toString()).apply();
        } catch (Exception e) { /* el historial es opcional */ }
    }

    private void resumen(int total, int confiables, long ahora) {
        if (total == ultTotal && confiables == ultConfiables) return;
        ultTotal = total;
        ultConfiables = confiables;
        try {
            JSONObject r = new JSONObject();
            r.put("t", ahora);
            r.put("total", total);
            r.put("confiables", confiables);
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString("resumen", r.toString()).apply();
        } catch (Exception e) { }
    }

    private void notificar(String pkg, String nombre, String nivel, String motivo) {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                if (nm.getNotificationChannel(CANAL) == null) {
                    nm.createNotificationChannel(new NotificationChannel(CANAL, "Vigía de audio", NotificationManager.IMPORTANCE_HIGH));
                }
                b = new Notification.Builder(this, CANAL);
            } else {
                b = new Notification.Builder(this);
            }
            String titulo = (PoloAudioReglas.ALERTA.equals(nivel) ? "⚠️ " : "ℹ️ ") + nombre + " suena en segundo plano";
            b.setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle(titulo)
                .setContentText(motivo)
                .setStyle(new Notification.BigTextStyle().bigText(motivo))
                .setAutoCancel(true);
            Intent abrir = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (abrir != null) {
                b.setContentIntent(PendingIntent.getActivity(this, 0, abrir,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            }
            nm.notify(Math.abs(pkg.hashCode()) + 7000, b.build());
        } catch (Exception e) { /* sin permiso de notificaciones: el aviso queda en el historial */ }
    }
}
