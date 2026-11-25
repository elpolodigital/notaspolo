# Vigía de audio: instalación en la app de Android

Estos 3 archivos son el lado nativo del vigía. **No los pude compilar contra tu proyecto** (no lo tengo): compilan
bien contra copias de las clases de Android/Capacitor y las reglas pasaron sus pruebas, pero la primera
compilación real en Android Studio es la prueba que falta.

## 1. Copiar los archivos Java

Copia `PoloAudioPlugin.java`, `PoloAudioListener.java` y `PoloAudioReglas.java` a la carpeta de tu proyecto donde
está `MainActivity.java`, normalmente `android/app/src/main/java/<tu/paquete>/`.

En los **3 archivos** cambia la primera línea `package com.CAMBIA.ESTE;` por el mismo `package` que tiene `MainActivity.java`.

## 2. Registrar el plugin en `MainActivity.java`

El registro va **antes** de `super.onCreate`:

```java
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PoloAudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
```

Si tu `MainActivity` ya registra otros plugins locales, solo agrega la línea `registerPlugin(...)` junto a ellos.

## 3. `AndroidManifest.xml`

**a)** Dentro de `<manifest>`, fuera de `<application>`. Sirve para que Android deje ver de dónde se instaló cada
reproductor (Play Store o no) **sin** pedir el permiso `QUERY_ALL_PACKAGES`, que Google Play restringe:

```xml
<queries>
    <intent><action android:name="android.media.browse.MediaBrowserService" /></intent>
    <intent>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
    </intent>
</queries>
```

**b)** Dentro de `<application>`:

```xml
<service
    android:name=".PoloAudioListener"
    android:exported="true"
    android:label="Notas Polo · Vigía de audio"
    android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
    <intent-filter>
        <action android:name="android.service.notification.NotificationListenerService" />
    </intent-filter>
</service>
```

Si el `package`/`namespace` de tu app es distinto del `package` de los Java, escribe el nombre completo en `android:name`.

## 4. Compilar e instalar

Sube a tu página los archivos web nuevos (`audio-vigia.js`, `index.html`, `sw.js`). Si la app **trae la página
empaquetada** (no la carga desde GitHub Pages), copia también esos archivos a la carpeta web y ejecuta
`npx cap sync android`. Después compila e instala la app.

## 5. Activarlo en el celular

1. Abre Notas Polo → menú ☰ → **🛡️ Vigía de audio**.
2. Marca **Activar el vigía**.
3. Pulsa **Dar acceso en Ajustes** y activa **Notas Polo** en «Acceso a notificaciones».
   - Si instalaste el APK a mano, en Android 13 o superior puede aparecer «Ajuste restringido». Se quita en
     Ajustes → Apps → Notas Polo → ⋮ → **Permitir ajustes restringidos**, y luego se da el acceso.
4. En Ajustes → Apps → Notas Polo → Batería, elige **Sin restricciones**; si no, el fabricante puede cerrar el servicio
   y no llegarán avisos con la app cerrada (la app ya da este mismo consejo para las alarmas).

## 6. Qué probar (una lista corta)

| Haz esto | Debe pasar |
|---|---|
| Reproduce algo en Spotify o YouTube Music desde Play Store | Nada. El resumen del panel dice «suenan 1 fuente(s), 1 de confianza». |
| Reproduce con el reproductor de música del fabricante | Nada (es del sistema). |
| Instala un reproductor conocido (p. ej. VLC) con un APK de su web y reprodúcelo | **Aviso** azul: conocido, pero fuera de tienda. |
| Instala una app de audio poco común con un APK y reprodúcela | **Alerta** roja (con la app cerrada, notificación del sistema). |
| Pulsa **Es normal** en un aviso y vuelve a reproducirla | Ya no avisa; aparece en «Marcadas como normales». |
| Con el vigía apagado, reproduce cualquier cosa | Nada. |
| Mientras suena música de otra app, usa 🎤 o 🎵 de Notas Polo | La música puede pausarse un momento (ver nota de abajo). |

## Nota: lo que NO controla el vigía

El vigía nunca toca el audio de otras apps. Pero tres funciones de Notas Polo **sí pueden interrumpirlo un momento, y
solo cuando tú las usas**: el dictado del 🎤 (Android pausa o baja la música mientras escucha), la lectura en voz alta
de respuestas (🔊) y las alarmas de tareas. Son comportamiento normal de Android, no se pueden evitar desde una
página web y no cierran ningún proceso.

## Para cuando la hagas pública

Google Play suele pedir una justificación clara para el permiso «Acceso a notificaciones». Conviene explicar en la
ficha que es opcional, que viene apagado y que solo se usa para ver qué reproductores están activos.
