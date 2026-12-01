/**
 * CONFIGURACIÓN GENERAL — único lugar que necesitas tocar.
 * Si vuelves a desplegar Apps Script como NUEVA implementación, cambia API_URL.
 * Si cambias API_URL, cámbiala también en functions/api/tienda.js (caché de Cloudflare).
 */
window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycby5Vn06djaK1OnuJSK7YOD2wed-DbfgPLKGzgDk3JlnWAARdzjykADVuExbK205bwtm/exec',
  MARCA: 'Cataloko',
  DOMINIO: 'cataloko.net.pe',
  CODIGO_PAIS: '51',
  MONEDA: 'S/',

  // WhatsApp para personas que quieren crear su tienda (botones "Crear mi tienda" de la portada).
  // Con código de país, solo números. Vacío = esos botones llevan a la sección de contacto.
  WHATSAPP_VENTAS: '',

  // Tiendas que aparecen en la vitrina de la portada (enlace de cada tienda, en orden)
  VITRINA: ['guisela']
};
