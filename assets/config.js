/**
 * CONFIGURACIÓN GENERAL — único lugar que necesitas tocar.
 * La API vive en el mismo servidor (Oracle): /api. No hace falta cambiarla al cambiar de dominio.
 */
window.APP_CONFIG = {
  API_URL: '/api',
  MARCA: 'Cataloko',
  DOMINIO: 'cataloko.net.pe',
  CODIGO_PAIS: '51',
  MONEDA: 'S/',

  // WhatsApp para personas que quieren crear su tienda (botones "Crear mi tienda" de la portada).
  // Con código de país, solo números. Vacío = esos botones llevan a la sección de contacto.
  WHATSAPP_VENTAS: '51940798299',

  // Respaldo de la vitrina: se usa solo si la API de la vitrina no responde.
  VITRINA: []
};
