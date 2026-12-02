/**
 * BACKEND MULTI-TIENDA (SAAS) - GOOGLE SHEETS + DRIVE + APPS SCRIPT
 * Incluye: Super Admin, Aislamiento por Tienda, Hash SHA-256 + Salt,
 * Tokens en CacheService, LockService y Caché de Catálogo.
 *
 * ⚠️ La copia oficial de este archivo está en GitHub (apps-script/Code.gs).
 *    Si lo cambias aquí, copia el cambio también allí.
 */

const SHEETS = {
  USUARIOS: 'Usuarios',
  CONFIG: 'Config_Tiendas',
  CATEGORIAS: 'Categorias',
  PRODUCTOS: 'Productos'
};

const SESSION_TTL = 14400; // 4 horas en segundos
const STORE_CACHE_TTL = 600; // 10 minutos en segundos
const CODIGO_PAIS = '51'; // Perú: se antepone a números de WhatsApp de 9 dígitos

/* ==========================================================================
   1. INSTALADOR AUTOMÁTICO (EJECUTAR UNA SOLA VEZ)
   ========================================================================== */
function inicializarPlataforma() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();

  // 1. Crear pestañas y encabezados si no existen
  crearHojaSiNoExiste(ss, SHEETS.USUARIOS, [
    'ID_Usuario', 'Slug_Tienda', 'Rol', 'Usuario', 'Password_Hash', 'Salt', 'Estado', 'Fecha_Creacion'
  ]);
  crearHojaSiNoExiste(ss, SHEETS.CONFIG, [
    'Slug_Tienda', 'Nombre_Tienda', 'Slogan', 'Logo_URL', 'Banner_URL',
    'Color_Primario', 'Color_Acento', 'Color_Fondo', 'WhatsApp', 'Redes_JSON', 'Folder_ID'
  ]);
  crearHojaSiNoExiste(ss, SHEETS.CATEGORIAS, [
    'ID_Cat', 'Slug_Tienda', 'Nombre_Tipo', 'Imagen_Cat_URL', 'Orden'
  ]);
  crearHojaSiNoExiste(ss, SHEETS.PRODUCTOS, [
    'ID_Prod', 'Slug_Tienda', 'Fecha', 'Nombre', 'ID_Cat',
    'Precio', 'Precio_Anterior', 'Descripcion', 'Imagenes_JSON', 'Destacado', 'Estado'
  ]);

  // 2. Crear carpeta raíz en Google Drive si no está configurada
  let rootFolderId = props.getProperty('ROOT_FOLDER_ID');
  if (!rootFolderId) {
    const folder = DriveApp.createFolder('Plataforma_Tiendas_Imagenes');
    rootFolderId = folder.getId();
    props.setProperty('ROOT_FOLDER_ID', rootFolderId);
  }

  // 3. Crear usuario SUPER_ADMIN inicial (si la tabla está vacía).
  //    La clave NO se guarda en el código (el repositorio es público):
  //    se toma de la propiedad de script INITIAL_ADMIN_PASSWORD o se genera
  //    una aleatoria y se muestra en el registro de ejecución.
  const sheetUsers = ss.getSheetByName(SHEETS.USUARIOS);
  if (sheetUsers.getLastRow() === 1) {
    const salt = Utilities.getUuid();
    const claveInicial = props.getProperty('INITIAL_ADMIN_PASSWORD') || Utilities.getUuid().slice(0, 12);
    const hash = hashPassword(claveInicial, salt);

    sheetUsers.appendRow([
      'USR-SUPER-01',
      'MASTER',
      'SUPER_ADMIN',
      'superadmin',
      hash,
      salt,
      'ACTIVO',
      new Date().toISOString()
    ]);
    Logger.log('🔑 Clave inicial de superadmin: ' + claveInicial + ' (cámbiala al entrar)');
  }

  Logger.log('✅ Plataforma inicializada correctamente. Carpeta Drive ID: ' + rootFolderId);
}

function crearHojaSiNoExiste(ss, nombre, encabezados) {
  let sheet = ss.getSheetByName(nombre);
  if (!sheet) {
    sheet = ss.insertSheet(nombre);
    sheet.appendRow(encabezados);
    sheet.getRange(1, 1, 1, encabezados.length)
      .setFontWeight('bold')
      .setBackground('#1E293B')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
}

/* ==========================================================================
   2. RUTAS HTTP (doGet = Lectura Pública / doPost = Acciones Seguras)
   ========================================================================== */
function doGet(e) {
  try {
    const action = (e.parameter.action || 'getStore').trim();

    if (action === 'getStore') {
      const slug = normalizarSlug(e.parameter.slug || '');
      if (!slug) return jsonResponse({ ok: false, error: 'Tienda no especificada.' });
      return jsonResponse(obtenerTiendaPublica(slug));
    }

    if (action === 'listStores') {
      return jsonResponse(obtenerVitrina());
    }

    // Migración al servidor propio: entrega TODAS las filas (incluye claves cifradas).
    // Solo funciona si existe la propiedad de script EXPORT_TOKEN y se envía igual en ?token=
    if (action === 'exportAll') {
      const tokenEsperado = PropertiesService.getScriptProperties().getProperty('EXPORT_TOKEN');
      if (!tokenEsperado || String(e.parameter.token || '') !== tokenEsperado) {
        return jsonResponse({ ok: false, error: 'No autorizado.' });
      }
      return jsonResponse({
        ok: true,
        exportado: new Date().toISOString(),
        usuarios: obtenerRegistros(SHEETS.USUARIOS),
        config: obtenerRegistros(SHEETS.CONFIG),
        categorias: obtenerRegistros(SHEETS.CATEGORIAS),
        productos: obtenerRegistros(SHEETS.PRODUCTOS)
      });
    }

    if (action === 'ping') {
      return jsonResponse({ ok: true, status: 'API Operativa', timestamp: new Date().toISOString() });
    }

    return jsonResponse({ ok: false, error: 'Acción GET no válida.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

const ACCIONES_ESCRITURA = [
  'sa_create_store', 'sa_update_password', 'sa_toggle_status', 'sa_delete_store',
  'admin_save_config', 'admin_save_category', 'admin_delete_category',
  'admin_save_product', 'admin_toggle_product', 'admin_delete_product'
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    const payload = JSON.parse(e.postData.contents || '{}');
    const action = String(payload.action || '');

    // Acciones públicas de autenticación (sin token)
    if (action === 'login') {
      return jsonResponse(autenticarUsuario(payload.usuario, payload.password));
    }
    if (action === 'logout') {
      if (payload.token) CacheService.getScriptCache().remove('TOK_' + payload.token);
      return jsonResponse({ ok: true });
    }

    // Validar sesión para todas las demás acciones
    const session = verificarToken(payload.token);
    if (!session) {
      return jsonResponse({ ok: false, authError: true, error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.' });
    }

    // Bloqueo de concurrencia solo para acciones que escriben en la hoja.
    // Leer (panel, lista de tiendas) y subir fotos a Drive no hacen fila.
    if (ACCIONES_ESCRITURA.indexOf(action) !== -1) {
      lock.waitLock(15000);
      locked = true;
    }

    // --- RUTAS EXCLUSIVAS DE SUPER ADMINISTRADOR ---
    if (action.startsWith('sa_')) {
      if (session.rol !== 'SUPER_ADMIN') {
        return jsonResponse({ ok: false, error: 'Acceso denegado. Se requiere rol de Super Administrador.' });
      }
      if (action === 'sa_list_stores') return jsonResponse(saListarTiendas());
      if (action === 'sa_create_store') return jsonResponse(saCrearTienda(payload));
      if (action === 'sa_update_password') return jsonResponse(saCambiarPassword(payload));
      if (action === 'sa_toggle_status') return jsonResponse(saCambiarEstado(payload));
      if (action === 'sa_delete_store') return jsonResponse(saEliminarTienda(payload));
    }

    // --- RUTAS DE INTRANET DE TIENDA (Aisladas por Slug) ---
    const targetSlug = session.rol === 'SUPER_ADMIN' && payload.slug
      ? normalizarSlug(payload.slug)
      : session.slug;

    if (action === 'admin_get_data') return jsonResponse(adminObtenerDatosTienda(targetSlug));
    if (action === 'admin_save_config') return jsonResponse(adminGuardarConfig(targetSlug, payload));
    if (action === 'admin_upload_image') return jsonResponse(adminSubirImagen(targetSlug, payload));
    if (action === 'admin_save_category') return jsonResponse(adminGuardarCategoria(targetSlug, payload));
    if (action === 'admin_delete_category') return jsonResponse(adminEliminarCategoria(targetSlug, payload.idCat));
    if (action === 'admin_save_product') return jsonResponse(adminGuardarProducto(targetSlug, payload));
    if (action === 'admin_toggle_product') return jsonResponse(adminCambiarEstadoProducto(targetSlug, payload.idProd, payload.estado));
    if (action === 'admin_delete_product') return jsonResponse(adminEliminarProducto(targetSlug, payload.idProd));

    return jsonResponse({ ok: false, error: 'Acción POST desconocida: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  } finally {
    if (locked) lock.releaseLock();
  }
}

/* ==========================================================================
   3. SEGURIDAD: HASH SHA-256 + SALT + TOKENS EN CACHÉ
   ========================================================================== */
function hashPassword(password, salt) {
  const raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + '::' + password,
    Utilities.Charset.UTF_8
  );
  return raw.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}

function autenticarUsuario(usuario, password) {
  if (!usuario || !password) return { ok: false, error: 'Ingresa usuario y contraseña.' };
  const userClean = String(usuario).trim().toLowerCase();
  const rows = obtenerRegistros(SHEETS.USUARIOS);

  const found = rows.find(r => String(r.Usuario).trim().toLowerCase() === userClean);
  if (!found) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  if (found.Estado !== 'ACTIVO') return { ok: false, error: 'Esta cuenta se encuentra suspendida. Contacta al administrador.' };

  const hashIngresado = hashPassword(String(password), String(found.Salt));
  if (hashIngresado !== String(found.Password_Hash)) {
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }

  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  const sessionData = {
    id: found.ID_Usuario,
    usuario: found.Usuario,
    rol: found.Rol,
    slug: found.Slug_Tienda
  };

  CacheService.getScriptCache().put('TOK_' + token, JSON.stringify(sessionData), SESSION_TTL);
  return { ok: true, token: token, user: sessionData };
}

function verificarToken(token) {
  if (!token) return null;
  const cached = CacheService.getScriptCache().get('TOK_' + token);
  if (!cached) return null;
  return JSON.parse(cached);
}

/* ==========================================================================
   4. LECTURA PÚBLICA CON CACHÉ DE ALTA VELOCIDAD
   ========================================================================== */
function obtenerTiendaPublica(slug) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'STORE_' + slug;
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  // Verificar que la tienda exista y esté ACTIVA
  const usuarios = obtenerRegistros(SHEETS.USUARIOS);
  const dueño = usuarios.find(u => u.Slug_Tienda === slug && u.Rol === 'TIENDA');
  if (!dueño) return { ok: false, notFound: true, error: 'La tienda solicitada no existe.' };
  if (dueño.Estado !== 'ACTIVO') return { ok: false, suspended: true, error: 'Esta tienda no se encuentra disponible temporalmente.' };

  const configs = obtenerRegistros(SHEETS.CONFIG);
  const config = configs.find(c => c.Slug_Tienda === slug);
  if (!config) return { ok: false, notFound: true, error: 'Configuración de tienda no encontrada.' };

  const categorias = obtenerRegistros(SHEETS.CATEGORIAS)
    .filter(c => c.Slug_Tienda === slug)
    .sort((a, b) => Number(a.Orden || 0) - Number(b.Orden || 0));

  const productos = obtenerRegistros(SHEETS.PRODUCTOS)
    .filter(p => p.Slug_Tienda === slug && p.Estado === 'ACTIVO')
    .map(p => ({
      id: p.ID_Prod,
      nombre: p.Nombre,
      idCat: p.ID_Cat,
      precio: Number(p.Precio || 0),
      precioAnterior: Number(p.Precio_Anterior || 0),
      descripcion: p.Descripcion || '',
      imagenes: safeJsonParse(p.Imagenes_JSON, []),
      destacado: p.Destacado === 'SI'
    }));

  const response = {
    ok: true,
    config: mapearConfig(config),
    categorias: categorias.map(c => ({
      id: c.ID_Cat,
      nombre: c.Nombre_Tipo,
      imagen: c.Imagen_Cat_URL || '',
      orden: Number(c.Orden || 0)
    })),
    productos: productos
  };

  try {
    cache.put(cacheKey, JSON.stringify(response), STORE_CACHE_TTL);
  } catch (e) {
    // Si supera 100KB, continúa sin romper la respuesta
  }
  return response;
}

function mapearConfig(config) {
  return {
    slug: config.Slug_Tienda,
    nombre: config.Nombre_Tienda,
    slogan: config.Slogan || '',
    logoUrl: config.Logo_URL || '',
    bannerUrl: config.Banner_URL || '',
    colorPrimario: config.Color_Primario || '#0F4C81',
    colorAcento: config.Color_Acento || '#E11D48',
    colorFondo: config.Color_Fondo || '#F8FAFC',
    whatsapp: normalizarWhatsapp(config.WhatsApp),
    redes: safeJsonParse(config.Redes_JSON, {})
  };
}

function limpiarCacheTienda(slug) {
  const cache = CacheService.getScriptCache();
  if (slug) cache.remove('STORE_' + slug);
  cache.remove('VITRINA');
}

/**
 * Vitrina pública de la portada: tiendas ACTIVAS con datos visibles y hasta 4 fotos.
 * No incluye usuarios, contraseñas ni carpetas de Drive.
 */
function obtenerVitrina() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('VITRINA');
  if (cached) return JSON.parse(cached);

  const activos = obtenerRegistros(SHEETS.USUARIOS)
    .filter(u => u.Rol === 'TIENDA' && u.Estado === 'ACTIVO')
    .map(u => u.Slug_Tienda);
  const configs = obtenerRegistros(SHEETS.CONFIG);
  const productos = obtenerRegistros(SHEETS.PRODUCTOS).filter(p => p.Estado === 'ACTIVO');

  const tiendas = activos.map(slug => {
    const config = configs.find(c => c.Slug_Tienda === slug);
    if (!config) return null;
    const propios = productos.filter(p => p.Slug_Tienda === slug);
    const muestra = propios
      .map(p => ({
        nombre: p.Nombre,
        precio: Number(p.Precio || 0),
        imagen: safeJsonParse(p.Imagenes_JSON, [])[0] || '',
        destacado: p.Destacado === 'SI'
      }))
      .filter(p => p.imagen)
      .sort((a, b) => Number(b.destacado) - Number(a.destacado))
      .slice(0, 4);
    return { config: mapearConfig(config), totalProductos: propios.length, productos: muestra };
  }).filter(Boolean)
    .sort((a, b) => b.totalProductos - a.totalProductos);

  const response = { ok: true, tiendas: tiendas };
  try {
    cache.put('VITRINA', JSON.stringify(response), STORE_CACHE_TTL);
  } catch (e) {}
  return response;
}

/* ==========================================================================
   5. FUNCIONES DEL SUPER ADMINISTRADOR
   ========================================================================== */
function saListarTiendas() {
  const usuarios = obtenerRegistros(SHEETS.USUARIOS);
  const configs = obtenerRegistros(SHEETS.CONFIG);
  const productos = obtenerRegistros(SHEETS.PRODUCTOS);

  const lista = usuarios.map(u => {
    const cfg = configs.find(c => c.Slug_Tienda === u.Slug_Tienda) || {};
    const totalProds = productos.filter(p => p.Slug_Tienda === u.Slug_Tienda).length;
    return {
      idUsuario: u.ID_Usuario,
      slug: u.Slug_Tienda,
      rol: u.Rol,
      usuario: u.Usuario,
      estado: u.Estado,
      fechaCreacion: u.Fecha_Creacion,
      nombreTienda: cfg.Nombre_Tienda || (u.Rol === 'SUPER_ADMIN' ? 'Administrador General' : ''),
      whatsapp: cfg.WhatsApp || '',
      totalProductos: totalProds
    };
  });

  return { ok: true, cuentas: lista };
}

function saCrearTienda(data) {
  const slug = normalizarSlug(data.slug);
  const usuario = String(data.usuario || '').trim().toLowerCase();
  const password = String(data.password || '').trim();
  const nombreTienda = String(data.nombreTienda || '').trim();
  const whatsapp = normalizarWhatsapp(data.whatsapp);

  if (!slug || !usuario || !password || !nombreTienda) {
    return { ok: false, error: 'Completa URL (slug), usuario, contraseña y nombre de la tienda.' };
  }
  if (['admin', 'superadmin', 'login', 'api', 'master', 'assets'].includes(slug)) {
    return { ok: false, error: 'Esa URL está reservada por el sistema.' };
  }

  const usuarios = obtenerRegistros(SHEETS.USUARIOS);
  if (usuarios.some(u => u.Slug_Tienda === slug)) return { ok: false, error: 'Ya existe una tienda con esa URL: /' + slug };
  if (usuarios.some(u => String(u.Usuario).toLowerCase() === usuario)) return { ok: false, error: 'Ese nombre de usuario ya está en uso.' };

  // Crear subcarpeta propia en Google Drive
  const rootId = PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID');
  const rootFolder = DriveApp.getFolderById(rootId);
  const storeFolder = rootFolder.createFolder(slug);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const salt = Utilities.getUuid();
  const hash = hashPassword(password, salt);
  const idUser = 'USR-' + Date.now();

  ss.getSheetByName(SHEETS.USUARIOS).appendRow([
    idUser, slug, 'TIENDA', usuario, hash, salt, 'ACTIVO', new Date().toISOString()
  ]);

  ss.getSheetByName(SHEETS.CONFIG).appendRow([
    slug, nombreTienda, 'Calidad y estilo en cada detalle', '', '',
    '#0F4C81', '#E11D48', '#F8FAFC', whatsapp, '{}', storeFolder.getId()
  ]);

  // Categoría inicial por defecto
  ss.getSheetByName(SHEETS.CATEGORIAS).appendRow([
    'CAT-' + Date.now(), slug, 'Destacados', '', 1
  ]);

  return { ok: true, message: 'Tienda creada exitosamente.', slug: slug };
}

function saCambiarPassword(data) {
  const idUsuario = data.idUsuario;
  const nuevaClave = String(data.nuevaPassword || '').trim();
  if (!idUsuario || nuevaClave.length < 4) {
    return { ok: false, error: 'La contraseña debe tener al menos 4 caracteres.' };
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.USUARIOS);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === idUsuario) {
      const nuevoSalt = Utilities.getUuid();
      const nuevoHash = hashPassword(nuevaClave, nuevoSalt);
      sheet.getRange(i + 1, 5).setValue(nuevoHash);
      sheet.getRange(i + 1, 6).setValue(nuevoSalt);
      return { ok: true, message: 'Contraseña actualizada de forma segura.' };
    }
  }
  return { ok: false, error: 'Usuario no encontrado.' };
}

function saCambiarEstado(data) {
  const idUsuario = data.idUsuario;
  const nuevoEstado = data.estado === 'ACTIVO' ? 'ACTIVO' : 'SUSPENDIDO';

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.USUARIOS);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === idUsuario) {
      if (values[i][2] === 'SUPER_ADMIN') return { ok: false, error: 'No puedes suspender al Super Administrador.' };
      sheet.getRange(i + 1, 7).setValue(nuevoEstado);
      limpiarCacheTienda(values[i][1]);
      return { ok: true, message: 'Estado actualizado a ' + nuevoEstado };
    }
  }
  return { ok: false, error: 'Usuario no encontrado.' };
}

function saEliminarTienda(data) {
  const slug = normalizarSlug(data.slug);
  if (!slug || slug === 'master') return { ok: false, error: 'No se puede eliminar esta cuenta.' };

  // Mover carpeta de Drive a la papelera si existe
  const configs = obtenerRegistros(SHEETS.CONFIG);
  const cfg = configs.find(c => c.Slug_Tienda === slug);
  if (cfg && cfg.Folder_ID) {
    try { DriveApp.getFolderById(cfg.Folder_ID).setTrashed(true); } catch (e) {}
  }

  eliminarFilasPorColumna(SHEETS.USUARIOS, 1, slug);
  eliminarFilasPorColumna(SHEETS.CONFIG, 0, slug);
  eliminarFilasPorColumna(SHEETS.CATEGORIAS, 1, slug);
  eliminarFilasPorColumna(SHEETS.PRODUCTOS, 1, slug);

  limpiarCacheTienda(slug);
  return { ok: true, message: 'Tienda y todos sus datos eliminados.' };
}

/* ==========================================================================
   6. FUNCIONES DE INTRANET DE CADA EMPRENDEDORA
   ========================================================================== */
function adminObtenerDatosTienda(slug) {
  const configs = obtenerRegistros(SHEETS.CONFIG);
  const config = configs.find(c => c.Slug_Tienda === slug);
  if (!config) return { ok: false, error: 'Tienda no encontrada.' };

  const categorias = obtenerRegistros(SHEETS.CATEGORIAS)
    .filter(c => c.Slug_Tienda === slug)
    .sort((a, b) => Number(a.Orden || 0) - Number(b.Orden || 0))
    .map(c => ({ id: c.ID_Cat, nombre: c.Nombre_Tipo, imagen: c.Imagen_Cat_URL || '', orden: Number(c.Orden || 0) }));

  const productos = obtenerRegistros(SHEETS.PRODUCTOS)
    .filter(p => p.Slug_Tienda === slug)
    .map(p => ({
      id: p.ID_Prod,
      fecha: p.Fecha,
      nombre: p.Nombre,
      idCat: p.ID_Cat,
      precio: Number(p.Precio || 0),
      precioAnterior: Number(p.Precio_Anterior || 0),
      descripcion: p.Descripcion || '',
      imagenes: safeJsonParse(p.Imagenes_JSON, []),
      destacado: p.Destacado === 'SI',
      estado: p.Estado
    }));

  return {
    ok: true,
    config: mapearConfig(config),
    categorias: categorias,
    productos: productos
  };
}

function adminSubirImagen(slug, data) {
  if (!data.base64) return { ok: false, error: 'Imagen vacía.' };
  const configs = obtenerRegistros(SHEETS.CONFIG);
  const cfg = configs.find(c => c.Slug_Tienda === slug);
  if (!cfg || !cfg.Folder_ID) return { ok: false, error: 'Carpeta de tienda no configurada.' };

  const folder = DriveApp.getFolderById(cfg.Folder_ID);
  const parts = data.base64.split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const rawBase64 = parts.length > 1 ? parts[1] : parts[0];
  const ext = mimeType.split('/')[1] || 'jpg';
  const fileName = (data.prefix || 'img') + '_' + Date.now() + '.' + ext;

  const blob = Utilities.newBlob(Utilities.base64Decode(rawBase64), mimeType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  // Enlace optimizado de carga ultrarrápida
  const urlOptimizada = 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w900';
  return { ok: true, url: urlOptimizada, fileId: file.getId() };
}

function adminGuardarConfig(slug, data) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.CONFIG);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === slug) {
      const rowNum = i + 1;
      sheet.getRange(rowNum, 2, 1, 9).setValues([[
        String(data.nombre || values[i][1]),
        String(data.slogan || ''),
        String(data.logoUrl !== undefined ? data.logoUrl : values[i][3]),
        String(data.bannerUrl !== undefined ? data.bannerUrl : values[i][4]),
        String(data.colorPrimario || '#0F4C81'),
        String(data.colorAcento || '#E11D48'),
        String(data.colorFondo || '#F8FAFC'),
        normalizarWhatsapp(data.whatsapp),
        JSON.stringify(data.redes || {})
      ]]);
      limpiarCacheTienda(slug);
      return { ok: true, message: 'Diseño y configuración guardados.' };
    }
  }
  return { ok: false, error: 'Configuración no encontrada.' };
}

function adminGuardarCategoria(slug, data) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.CATEGORIAS);
  const nombre = String(data.nombre || '').trim();
  if (!nombre) return { ok: false, error: 'Escribe el nombre de la categoría.' };

  if (data.idCat) {
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (values[i][0] === data.idCat && values[i][1] === slug) {
        sheet.getRange(i + 1, 3, 1, 3).setValues([[nombre, data.imagen || '', Number(data.orden || i)]]);
        limpiarCacheTienda(slug);
        return { ok: true, id: data.idCat };
      }
    }
  }

  const newId = 'CAT-' + Date.now();
  sheet.appendRow([newId, slug, nombre, data.imagen || '', Number(data.orden || 99)]);
  limpiarCacheTienda(slug);
  return { ok: true, id: newId };
}

function adminEliminarCategoria(slug, idCat) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.CATEGORIAS);
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i][0] === idCat && values[i][1] === slug) {
      sheet.deleteRow(i + 1);
      limpiarCacheTienda(slug);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Categoría no encontrada.' };
}

function adminGuardarProducto(slug, data) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.PRODUCTOS);
  const nombre = String(data.nombre || '').trim();
  if (!nombre) return { ok: false, error: 'El producto necesita un nombre.' };

  const imagenes = Array.isArray(data.imagenes) ? data.imagenes : [];
  const buildRow = (fecha, estadoActual) => {
    const estado = data.estado
      ? (data.estado === 'AGOTADO' ? 'AGOTADO' : 'ACTIVO')
      : (estadoActual || 'ACTIVO');
    return [
      fecha,
      nombre,
      String(data.idCat || ''),
      Number(data.precio || 0),
      Number(data.precioAnterior || 0),
      String(data.descripcion || ''),
      JSON.stringify(imagenes),
      data.destacado ? 'SI' : 'NO',
      estado
    ];
  };

  if (data.idProd) {
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (values[i][0] === data.idProd && values[i][1] === slug) {
        // Al editar se conservan la fecha de creación y el estado (ACTIVO/AGOTADO)
        sheet.getRange(i + 1, 3, 1, 9).setValues([buildRow(values[i][2] || new Date().toISOString(), values[i][10])]);
        limpiarCacheTienda(slug);
        return { ok: true, id: data.idProd };
      }
    }
  }

  const newId = 'PROD-' + Date.now();
  sheet.appendRow([newId, slug, ...buildRow(new Date().toISOString(), 'ACTIVO')]);
  limpiarCacheTienda(slug);
  return { ok: true, id: newId };
}

function adminCambiarEstadoProducto(slug, idProd, estado) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.PRODUCTOS);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === idProd && values[i][1] === slug) {
      sheet.getRange(i + 1, 11).setValue(estado === 'AGOTADO' ? 'AGOTADO' : 'ACTIVO');
      limpiarCacheTienda(slug);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Producto no encontrado.' };
}

function adminEliminarProducto(slug, idProd) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.PRODUCTOS);
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i][0] === idProd && values[i][1] === slug) {
      sheet.deleteRow(i + 1);
      limpiarCacheTienda(slug);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Producto no encontrado.' };
}

/* ==========================================================================
   7. UTILIDADES INTERNAS
   ========================================================================== */
function obtenerRegistros(nombreHoja) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombreHoja);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  const headers = data[0];
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = row[idx]; });
    return obj;
  });
}

function eliminarFilasPorColumna(nombreHoja, colIndex, valor) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombreHoja);
  const values = sheet.getDataRange().getValues();
  for (let i = values.length - 1; i >= 1; i--) {
    if (String(values[i][colIndex]) === String(valor)) {
      sheet.deleteRow(i + 1);
    }
  }
}

function normalizarSlug(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Deja solo dígitos y antepone el código de país a celulares peruanos de 9 dígitos. */
function normalizarWhatsapp(valor) {
  const digits = String(valor || '').replace(/\D/g, '');
  if (digits.length === 9 && digits.charAt(0) === '9') return CODIGO_PAIS + digits;
  return digits;
}

function safeJsonParse(str, fallback) {
  try { return JSON.parse(str); } catch (e) { return fallback; }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
