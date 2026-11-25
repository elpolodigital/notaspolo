// Configuración de la conexión con Google Sheets.
// Sigue los pasos del README para obtener estos valores.
const CONFIG = {
  // URL de la aplicación web de Apps Script (termina en /exec)
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbw8MIvn7rAb43TXC_YHAxvRE2zJ7AUPZYojn3fpLgveHWSVhFvHQCDOowIuu_qpJRVELA/exec",
  // Debe ser EXACTAMENTE igual al TOKEN de google-apps-script.gs
  TOKEN: "polodulce",
  // Página de los juegos (otro repositorio). La zona «Juegos» la muestra dentro de un marco y ofrece abrirla en otra pestaña.
  JUEGOS_URL: "https://elpolodancer.github.io/PoloAijuegos/index.html",
  // ID de cliente de Google para "Iniciar sesión con Google" (termina en
  // .apps.googleusercontent.com). Sigue los pasos del README. Si lo dejas vacío,
  // la barra lateral avisa que falta configurarlo.
  GOOGLE_CLIENT_ID: "76727611900-lv1baflcpv7fni9a3op4drbctjnjbkad.apps.googleusercontent.com",
  // Configuración web de Firebase (Consola de Firebase → Configuración del proyecto →
  // Tus apps → Configuración del SDK). Estos valores no son secretos: la seguridad
  // real se define en las reglas de Firebase y en los dominios autorizados.
  FIREBASE: {
    apiKey: "AIzaSyBVFtYZa91IsvATUWfaUuehnqOX-oHp3KU",
    authDomain: "portalpolo-864b8.firebaseapp.com",
    databaseURL: "https://portalpolo-864b8-default-rtdb.firebaseio.com",
    projectId: "portalpolo-864b8",
    storageBucket: "portalpolo-864b8.firebasestorage.app",
    messagingSenderId: "128951436308",
    appId: "1:128951436308:web:1e37158a33563ebe8f1301",
    measurementId: "G-RJ1B22CFWR",
  },
};
