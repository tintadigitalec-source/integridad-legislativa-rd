/**
 * «Antes de votar: ¿esta ley va a funcionar?» — Matriz de Impacto Criminal
 * Tinta Digital · Programa de Integridad Legislativa (IRI)
 *
 * Versión pública: la página no pide iniciar sesión.
 * La clave de la API de Gemini vive en «Propiedades del script» (GEMINI_API_KEY),
 * nunca en la página que ven los usuarios.
 */

// Modelos que se prueban en orden si alguno no está disponible para la clave.
var MODELOS = ['gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.0-flash'];

// La página de la app se guarda en Drive (app-antes-de-votar-Index.html).
// Para actualizar la app basta con reemplazar ese archivo en Drive.
var ARCHIVO_APP_ID = '1jVRg6GfveCMvtEd7Azjjp7Z3K1dVEDrS';

function obtenerHtmlApp() {
  var cache = CacheService.getScriptCache();
  var html = cache.get('html_app');
  if (!html) {
    html = DriveApp.getFileById(ARCHIVO_APP_ID).getBlob().getDataAsString('UTF-8');
    try { cache.put('html_app', html, 600); } catch (e) {}
  }
  return html;
}

function doGet() {
  return HtmlService.createHtmlOutput(obtenerHtmlApp())
    .setTitle('Antes de votar: ¿esta ley va a funcionar? · Matriz de Impacto Criminal')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Recibe el cuerpo JSON que arma la página y lo envía a la API de Gemini.
 * Devuelve la respuesta de la API como texto JSON, o {error: "..."}.
 */
function callGemini(body) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!key) {
    return JSON.stringify({ error: 'Falta configurar la clave GEMINI_API_KEY en Propiedades del script.' });
  }
  var modeloFijo = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL');
  var modelos = modeloFijo ? [modeloFijo] : MODELOS;

  var ultimoError = '';
  for (var i = 0; i < modelos.length; i++) {
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelos[i] + ':generateContent';
    var resp;
    try {
      resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: { 'x-goog-api-key': key },
        payload: body,
        muteHttpExceptions: true
      });
    } catch (e) {
      ultimoError = String(e);
      continue;
    }
    var code = resp.getResponseCode();
    if (code === 200) return resp.getContentText();
    ultimoError = 'HTTP ' + code + ' (' + modelos[i] + '): ' + resp.getContentText().slice(0, 300);
    // Si el modelo no existe o no está permitido, probar el siguiente; otros errores se devuelven.
    if (code !== 404 && code !== 400 && code !== 403) break;
  }
  return JSON.stringify({ error: 'No se pudo completar el análisis. ' + ultimoError });
}

/**
 * Motor para la versión en GitHub Pages:
 * tintadigitalec-source.github.io/integridad-legislativa-rd/app/
 * Recibe por POST el mismo cuerpo JSON y devuelve la respuesta de la IA.
 */
function doPost(e) {
  var body = (e && e.postData && e.postData.contents) || '';
  var out;
  try {
    out = callGemini(body);
  } catch (err) {
    out = JSON.stringify({ error: String(err) });
  }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

/** Prueba rápida desde el editor: Ejecutar > probarConexion */
function probarConexion() {
  var r = callGemini(JSON.stringify({ contents: [{ parts: [{ text: 'Responde solo: OK' }] }] }));
  Logger.log(r.slice(0, 500));
}
