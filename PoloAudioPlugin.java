package com.CAMBIA.ESTE;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

/**
 * Puente entre la página (audio-vigia.js) y el servicio PoloAudioListener.
 * Métodos: estado, configurar, historial, limpiarHistorial, abrirAjustesAcceso.   Evento: audioAlerta.
 */
@CapacitorPlugin(name = "PoloAudio")
public class PoloAudioPlugin extends Plugin {

    @Override
    public void load() {
        PoloAudioListener.oyente = new PoloAudioListener.Oyente() {
            @Override public void alAlerta(JSONObject alerta) {
                try { notifyListeners("audioAlerta", new JSObject(alerta.toString())); } catch (Exception e) { }
            }
        };
    }

    @Override
    protected void handleOnDestroy() {
        PoloAudioListener.oyente = null;
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PoloAudioListener.PREFS, Context.MODE_PRIVATE);
    }

    private boolean accesoConcedido() {
        String lista = Settings.Secure.getString(getContext().getContentResolver(), "enabled_notification_listeners");
        return lista != null && lista.contains(getContext().getPackageName() + "/");
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject r = new JSObject();
        r.put("accesoConcedido", accesoConcedido());
        try { r.put("resumen", new JSObject(prefs().getString("resumen", "{}"))); } catch (Exception e) { r.put("resumen", new JSObject()); }
        call.resolve(r);
    }

    /** Recibe la configuración como texto JSON: { activo, anonimos, tiendas[], conocidas[], aprobadas[] } */
    @PluginMethod
    public void configurar(PluginCall call) {
        String cfg = call.getString("config", "{}");
        prefs().edit().putString("config", cfg).apply();
        call.resolve();
    }

    @PluginMethod
    public void historial(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("items", new JSArray(prefs().getString("historial", "[]"))); } catch (Exception e) { r.put("items", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void limpiarHistorial(PluginCall call) {
        prefs().edit().remove("historial").apply();
        call.resolve();
    }

    /** Abre la pantalla de Android donde se concede «Acceso a notificaciones». */
    @PluginMethod
    public void abrirAjustesAcceso(PluginCall call) {
        try {
            Intent i = new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir los ajustes: " + e.getMessage());
        }
    }
}
