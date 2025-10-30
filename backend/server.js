// server.js

const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

const fs = require('fs');
const multer = require('multer');

// --- CONFIGURACIÓN DE MULTER PARA SUBIDA DE ARCHIVOS ---
const profileUploadsDir = path.join(__dirname, 'uploads/profiles');
if (!fs.existsSync(profileUploadsDir)){
    fs.mkdirSync(profileUploadsDir, { recursive: true });
}

const profileStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, profileUploadsDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const uploadProfile = multer({ storage: profileStorage });

// --- SERVIR ARCHIVOS ESTÁTICOS ---
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '../frontend')));

// Configuración de la base de datos
const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true
});

const promisePool = db.promise();

// Middleware de autenticación
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido' });
    }
    req.user = user;
    next();
  });
};

// Middleware de autorización de Admin
const authorizeAdmin = (req, res, next) => {
  if (req.user.rol !== 'Admin') {
    return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de Administrador.' });
  }
  next();
};


// ============================================
// RUTAS DE AUTENTICACIÓN
// ============================================
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [usuarios] = await promisePool.query(
      `SELECT u.*, r.nombre_rol 
       FROM usuario u 
       INNER JOIN roles r ON u.rol_id = r.id_rol 
       WHERE u.email = ?`,
      [email]
    );
    if (usuarios.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }
    const usuario = usuarios[0];
    const passwordValido = await bcrypt.compare(password, usuario.password);
    if (!passwordValido) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }
    const token = jwt.sign(
      { id: usuario.id_usuario, email: usuario.email, rol: usuario.nombre_rol },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({
      token,
      usuario: {
        id: usuario.id_usuario,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        email: usuario.email,
        rol: usuario.nombre_rol
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// ============================================
// RUTAS DE USUARIOS (Protegidas por Admin)
// ============================================
app.get('/api/usuarios', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const [usuarios] = await promisePool.query(
      `SELECT u.id_usuario, u.nombre, u.apellido, u.email, u.foto_perfil, r.nombre_rol
       FROM usuario u
       INNER JOIN roles r ON u.rol_id = r.id_rol`
    );
    res.json(usuarios);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
});

app.post('/api/usuarios', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { nombre, apellido, email, password, rol_id } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await promisePool.query(
      'INSERT INTO usuario (nombre, apellido, email, password, rol_id) VALUES (?, ?, ?, ?, ?)',
      [nombre, apellido, email, hashedPassword, rol_id]
    );
    res.status(201).json({ id: result.insertId, mensaje: 'Usuario creado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});

app.put('/api/usuarios/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, apellido, email, rol_id } = req.body;
    await promisePool.query(
      'UPDATE usuario SET nombre = ?, apellido = ?, email = ?, rol_id = ? WHERE id_usuario = ?',
      [nombre, apellido, email, rol_id, id]
    );
    res.json({ mensaje: 'Usuario actualizado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar usuario' });
  }
});

app.delete('/api/usuarios/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await promisePool.query('DELETE FROM usuario WHERE id_usuario = ?', [id]);
    res.json({ mensaje: 'Usuario eliminado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar usuario' });
  }
});

app.put('/api/usuarios/:id/foto', authenticateToken, authorizeAdmin, uploadProfile.single('foto'), async (req, res) => {
    try {
        const { id } = req.params;
        if (!req.file) {
            return res.status(400).json({ error: 'No se ha subido ningún archivo.' });
        }
        const foto_perfil = req.file.filename;
        await promisePool.query(
            'UPDATE usuario SET foto_perfil = ? WHERE id_usuario = ?',
            [foto_perfil, id]
        );
        res.json({ 
            mensaje: 'Foto de perfil actualizada exitosamente',
            filePath: `/uploads/profiles/${foto_perfil}` 
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al actualizar la foto de perfil' });
    }
});

// ============================================
// RUTAS DE MATERIALES
// ============================================
app.get('/api/materiales', authenticateToken, async (req, res) => {
  try {
    const [materiales] = await promisePool.query(
      `SELECT m.*, c.nombre_categoria 
       FROM material m
       LEFT JOIN categoria_material c ON m.categoria_id = c.id_categoria` // Cambiado a LEFT JOIN por si hay categorías nulas
    );
    res.json(materiales);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener materiales' });
  }
});

app.post('/api/materiales', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { nombre_material, descripcion_material, umbral_minimo, cantidad, estado, categoria_id } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO material (nombre_material, descripcion_material, umbral_minimo, cantidad, estado, categoria_id) VALUES (?, ?, ?, ?, ?, ?)',
      [nombre_material, descripcion_material, umbral_minimo, cantidad, estado, categoria_id]
    );
    res.status(201).json({ id: result.insertId, mensaje: 'Material creado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear material' });
  }
});

app.put('/api/materiales/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_material, descripcion_material, umbral_minimo, cantidad, estado, categoria_id } = req.body;
    await promisePool.query(
      'UPDATE material SET nombre_material = ?, descripcion_material = ?, umbral_minimo = ?, cantidad = ?, estado = ?, categoria_id = ? WHERE id_material = ?',
      [nombre_material, descripcion_material, umbral_minimo, cantidad, estado, categoria_id, id]
    );
    res.json({ mensaje: 'Material actualizado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar material' });
  }
});

app.delete('/api/materiales/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await promisePool.query('DELETE FROM material WHERE id_material = ?', [id]);
    res.json({ mensaje: 'Material eliminado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar material' });
  }
});

// ============================================
// RUTAS DE EVENTOS
// ============================================
app.get('/api/eventos', authenticateToken, async (req, res) => {
  try {
    const [eventos] = await promisePool.query('SELECT * FROM evento');
    const eventosParaCalendario = eventos.map(evento => ({
      id: evento.id_evento,
      title: evento.nombre_evento,
      start: evento.fecha + (evento.hora ? 'T' + evento.hora : ''),
      descripcion: evento.descripcion,
      notas_internas: evento.notas_internas
    }));
    res.json(eventosParaCalendario);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener eventos' });
  }
});

app.post('/api/eventos', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { nombre_evento, fecha, hora, descripcion, notas_internas, plantilla } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO evento (nombre_evento, fecha, hora, descripcion, notas_internas, plantilla) VALUES (?, ?, ?, ?, ?, ?)',
      [nombre_evento, fecha, hora, descripcion, notas_internas, plantilla]
    );
    res.status(201).json({ id: result.insertId, mensaje: 'Evento creado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear evento' });
  }
});

app.put('/api/eventos/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_evento, fecha, hora, descripcion, notas_internas, plantilla } = req.body;
    await promisePool.query(
      'UPDATE evento SET nombre_evento = ?, fecha = ?, hora = ?, descripcion = ?, notas_internas = ?, plantilla = ? WHERE id_evento = ?',
      [nombre_evento, fecha, hora, descripcion, notas_internas, plantilla, id]
    );
    res.json({ mensaje: 'Evento actualizado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar evento' });
  }
});

app.delete('/api/eventos/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await promisePool.query('DELETE FROM material_evento WHERE evento_id = ?', [id]);
    await promisePool.query('DELETE FROM evento WHERE id_evento = ?', [id]);
    res.json({ mensaje: 'Evento y sus asignaciones eliminados exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar evento' });
  }
});

// Obtener materiales de un evento
app.get('/api/eventos/:id/materiales', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [materiales] = await promisePool.query(
      `SELECT m.*, me.cantidad_asignada, me.estado_devolucion
       FROM material_evento me
       INNER JOIN material m ON me.material_id = m.id_material
       WHERE me.evento_id = ?`,
      [id]
    );
    res.json(materiales);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener materiales del evento' });
  }
});


// ============================================
// === INICIO DE LA LÓGICA DE ASIGNACIÓN (MODIFICADA) ===
// ============================================

// PASO 1: TÉCNICO SOLICITA MATERIAL (MODIFICADO)
// Esta ruta ahora solo CREA LA SOLICITUD. No resta stock.
app.post('/api/eventos/:id/materiales', authenticateToken, async (req, res) => {
  
  const { id: evento_id } = req.params;
  const { material_id, cantidad_asignada } = req.body;
  const cantidad = parseInt(cantidad_asignada);

  if (isNaN(cantidad) || cantidad <= 0) {
    return res.status(400).json({ error: 'La cantidad solicitada debe ser un número positivo.' });
  }

  try {
    // Simplemente insertamos o actualizamos la solicitud con estado 'Pendiente'
    const sqlQueryAsignacion = `
      INSERT INTO material_evento 
        (material_id, evento_id, cantidad_asignada, estado_devolucion) 
      VALUES 
        (?, ?, ?, 'Pendiente')
      ON DUPLICATE KEY UPDATE
        cantidad_asignada = cantidad_asignada + VALUES(cantidad_asignada),
        estado_devolucion = 'Pendiente'
    `;
    await promisePool.query(sqlQueryAsignacion, [material_id, evento_id, cantidad]);
    
    // NO HAY TRANSACCIÓN, NO SE TOCA EL STOCK AQUÍ
    
    res.status(201).json({ mensaje: 'Solicitud de material enviada para aprobación' });

  } catch (error) {
    console.error('Error al crear solicitud:', error.message);
    res.status(500).json({ error: 'Error al crear la solicitud de material' });
  }
});

// PASO 2: ADMIN VE LAS SOLICITUDES PENDIENTES (NUEVA RUTA)
app.get('/api/asignaciones/pendientes', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const [solicitudes] = await promisePool.query(
      `SELECT 
         me.evento_id, 
         me.material_id, 
         me.cantidad_asignada, 
         e.nombre_evento, 
         m.nombre_material,
         m.cantidad as stock_actual
       FROM material_evento me
       JOIN evento e ON me.evento_id = e.id_evento
       JOIN material m ON me.material_id = m.id_material
       WHERE me.estado_devolucion = 'Pendiente'
       ORDER BY e.fecha ASC`
    );
    res.json(solicitudes);
  } catch (error) {
    console.error('Error al obtener solicitudes pendientes:', error);
    res.status(500).json({ error: 'Error al obtener solicitudes pendientes' });
  }
});

// PASO 3: ADMIN APRUEBA SOLICITUD (NUEVA RUTA)
// Aquí es donde ocurre la transacción de stock
app.post('/api/asignaciones/aprobar', authenticateToken, authorizeAdmin, async (req, res) => {
  const { evento_id, material_id, cantidad_asignada } = req.body;
  
  const cantidad = parseInt(cantidad_asignada);

  let connection;
  try {
    connection = await promisePool.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT cantidad FROM material WHERE id_material = ? FOR UPDATE',
      [material_id]
    );

    if (rows.length === 0) throw new Error('El material no existe.');
    
    const stockActual = rows[0].cantidad;

    if (stockActual < cantidad) {
      throw new Error(`Stock insuficiente. Disponible: ${stockActual}, Solicitado: ${cantidad}`);
    }

    // Restar del inventario principal
    await connection.query(
      'UPDATE material SET cantidad = cantidad - ? WHERE id_material = ?',
      [cantidad, material_id]
    );

    // Actualizar el estado de la asignación a 'Asignado'
    await connection.query(
      'UPDATE material_evento SET estado_devolucion = "Asignado" WHERE evento_id = ? AND material_id = ?',
      [evento_id, material_id]
    );
    
    await connection.commit();
    res.json({ mensaje: 'Solicitud aprobada y stock actualizado.' });

  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error al aprobar solicitud:', error.message);
    res.status(400).json({ error: error.message || 'Error al aprobar la solicitud' });
  } finally {
    if (connection) connection.release();
  }
});

// PASO 4: ADMIN DENIEGA SOLICITUD (NUEVA RUTA)
app.post('/api/asignaciones/denegar', authenticateToken, authorizeAdmin, async (req, res) => {
  const { evento_id, material_id } = req.body;

  try {
    // Simplemente eliminamos la solicitud. El stock nunca se tocó.
    await promisePool.query(
      'DELETE FROM material_evento WHERE evento_id = ? AND material_id = ? AND estado_devolucion = "Pendiente"',
      [evento_id, material_id]
    );
    res.json({ mensaje: 'Solicitud denegada y eliminada.' });
  } catch (error) {
    console.error('Error al denegar solicitud:', error.message);
    res.status(500).json({ error: 'Error al denegar la solicitud' });
  }
});


// ============================================
// RUTAS DE MODIFICACIÓN/ELIMINACIÓN DE ASIGNACIÓN (TÉCNICO)
// ============================================

// Modificar la cantidad de un material en un evento
app.put('/api/eventos/:evento_id/materiales/:material_id', authenticateToken, async (req, res) => {
  const { evento_id, material_id } = req.params;
  const { nueva_cantidad, cantidad_actual, estado_actual } = req.body; // Necesitamos el estado actual

  const nuevaCantidadNum = parseInt(nueva_cantidad);
  const cantidadActualNum = parseInt(cantidad_actual);
  
  if (isNaN(nuevaCantidadNum) || nuevaCantidadNum < 0) {
    return res.status(400).json({ error: 'La nueva cantidad no es válida.' });
  }

  // Si la solicitud aún está 'Pendiente', solo actualizamos la cantidad solicitada.
  if (estado_actual === 'Pendiente') {
    await promisePool.query(
      'UPDATE material_evento SET cantidad_asignada = ? WHERE evento_id = ? AND material_id = ?',
      [nuevaCantidadNum, evento_id, material_id]
    );
    return res.json({ mensaje: 'Solicitud de cantidad actualizada.' });
  }

  // Si ya está 'Asignado', debemos ajustar el stock general
  const diferenciaStock = nuevaCantidadNum - cantidadActualNum;

  let connection;
  try {
    connection = await promisePool.getConnection();
    await connection.beginTransaction();

    if (diferenciaStock > 0) { // Aumentando cantidad
      const [rows] = await connection.query(
        'SELECT cantidad FROM material WHERE id_material = ? FOR UPDATE',
        [material_id]
      );
      const stockActual = rows[0].cantidad;
      if (stockActual < diferenciaStock) {
        throw new Error(`Stock insuficiente. Solo puedes añadir ${stockActual} más.`);
      }
      await connection.query(
        'UPDATE material SET cantidad = cantidad - ? WHERE id_material = ?',
        [diferenciaStock, material_id]
      );
    } 
    else if (diferenciaStock < 0) { // Reduciendo cantidad
      await connection.query(
        'UPDATE material SET cantidad = cantidad + ? WHERE id_material = ?',
        [Math.abs(diferenciaStock), material_id]
      );
    }

    await connection.query(
      'UPDATE material_evento SET cantidad_asignada = ? WHERE evento_id = ? AND material_id = ?',
      [nuevaCantidadNum, evento_id, material_id]
    );

    await connection.commit();
    res.json({ mensaje: 'Cantidad actualizada y stock ajustado.' });

  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error al modificar cantidad:', error.message);
    res.status(400).json({ error: error.message || 'Error al modificar cantidad' });
  } finally {
    if (connection) connection.release();
  }
});


// Eliminar un material de un evento (y devolver stock SI ESTABA ASIGNADO)
app.delete('/api/eventos/:evento_id/materiales/:material_id', authenticateToken, async (req, res) => {
  const { evento_id, material_id } = req.params;

  let connection;
  try {
    connection = await promisePool.getConnection();
    await connection.beginTransaction();

    // 1. Ver qué cantidad y estado tiene
    const [rows] = await connection.query(
      'SELECT cantidad_asignada, estado_devolucion FROM material_evento WHERE evento_id = ? AND material_id = ?',
      [evento_id, material_id]
    );

    if (rows.length > 0) {
      const { cantidad_asignada, estado_devolucion } = rows[0];

      // 2. Si estaba 'Asignado' o 'Devuelto', devolvemos el stock. Si estaba 'Pendiente', no.
      // (Asumimos que si está 'Devuelto' en la lista y se borra, es un ajuste y el stock debe volver)
      if (estado_devolucion === 'Asignado' || estado_devolucion === 'Devuelto') {
        await connection.query(
          'UPDATE material SET cantidad = cantidad + ? WHERE id_material = ?',
          [cantidad_asignada, material_id]
        );
      }
    }

    // 3. Eliminar la asignación del evento
    await connection.query(
      'DELETE FROM material_evento WHERE evento_id = ? AND material_id = ?',
      [evento_id, material_id]
    );

    await connection.commit();
    res.json({ mensaje: 'Material eliminado del evento y stock ajustado.' });

  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Error al eliminar material:', error.message);
    res.status(400).json({ error: error.message || 'Error al eliminar material' });
  } finally {
    if (connection) connection.release();
  }
});

// ============================================
// RUTAS DE PROVEEDORES (Solo Admin)
// ============================================
app.get('/api/proveedores', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const [proveedores] = await promisePool.query('SELECT * FROM proveedor');
    res.json(proveedores);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener proveedores' });
  }
});

app.post('/api/proveedores', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { nombre_proveedor, contacto, telefono, email, observaciones } = req.body;
    const [result] = await promisePool.query(
      'INSERT INTO proveedor (nombre_proveedor, contacto, telefono, email, observaciones) VALUES (?, ?, ?, ?, ?)',
      [nombre_proveedor, contacto, telefono, email, observaciones]
    );
    res.status(201).json({ id: result.insertId, mensaje: 'Proveedor creado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear proveedor' });
  }
});

app.put('/api/proveedores/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_proveedor, contacto, telefono, email, observaciones } = req.body;
    await promisePool.query(
      'UPDATE proveedor SET nombre_proveedor = ?, contacto = ?, telefono = ?, email = ?, observaciones = ? WHERE id_proveedor = ?',
      [nombre_proveedor, contacto, telefono, email, observaciones, id]
    );
    res.json({ mensaje: 'Proveedor actualizado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar proveedor' });
  }
});

app.delete('/api/proveedores/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await promisePool.query('DELETE FROM proveedor WHERE id_proveedor = ?', [id]);
    res.json({ mensaje: 'Proveedor eliminado exitosamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar proveedor' });
  }
});

app.get('/api/roles', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const [roles] = await promisePool.query('SELECT * FROM roles');
    res.json(roles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener roles' });
  }
});

app.get('/api/categorias', authenticateToken, async (req, res) => {
  try {
    const [categorias] = await promisePool.query('SELECT * FROM categoria_material');
    res.json(categorias);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener categorías' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});