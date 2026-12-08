package com.CAMBIA.ESTE;

// Reglas del Vigía de audio (sin nada de Android, para poder probarlas aparte).
// Devuelve { nivel, motivo }:  "ok" (no se avisa) | "aviso" (poco importante) | "alerta" (fuente inusual).
// Si cambias estas reglas, cámbialas igual en la explicación del README (sección «Vigía de audio»).
final class PoloAudioReglas {
    static final String OK = "ok";
    static final String AVISO = "aviso";
    static final String ALERTA = "alerta";

    private PoloAudioReglas() {}

    static String[] evaluar(boolean propia, boolean aprobada, boolean visible, boolean sistema,
                            boolean deTiendaConfiable, boolean conocida) {
        if (propia) return new String[] { OK, "Es esta misma app." };
        if (aprobada) return new String[] { OK, "La marcaste como normal." };
        // Si Android no deja ver el paquete no se puede saber de dónde viene: es un aviso, nunca una alerta
        if (!visible) return new String[] { AVISO, "No pude verificar de dónde se instaló esta app." };
        if (sistema) return new String[] { OK, "Es parte del sistema." };
        if (deTiendaConfiable) return new String[] { OK, "Se instaló desde una tienda de confianza." };
        if (conocida) {
            return new String[] { AVISO,
                "Es un reproductor conocido, pero no se instaló desde una tienda de confianza. ¿La instalaste tú?" };
        }
        return new String[] { ALERTA,
            "App poco común sonando en segundo plano, y no se instaló desde una tienda de confianza." };
    }
}
