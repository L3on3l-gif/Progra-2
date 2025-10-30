/*
SQLyog Community v13.3.1 (64 bit)
MySQL - 8.0.43 : Database - base_de_datos_meka
*********************************************************************
*/

/*!40101 SET NAMES utf8 */;

/*!40101 SET SQL_MODE=''*/;

/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
CREATE DATABASE /*!32312 IF NOT EXISTS*/`base_de_datos_meka` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `base_de_datos_meka`;

/* PASO 1: Borrar tablas en orden de dependencia (hijos primero) 
  Se borran las tablas que tienen claves foráneas primero.
*/

DROP TABLE IF EXISTS `historial_movimiento`;
DROP TABLE IF EXISTS `material_evento`;
DROP TABLE IF EXISTS `reporte`;
DROP TABLE IF EXISTS `material`;
DROP TABLE IF EXISTS `usuario`;

/* Ahora se pueden borrar las tablas 'padre' de las que dependían las anteriores.
*/

DROP TABLE IF EXISTS `categoria_material`;
DROP TABLE IF EXISTS `evento`;
DROP TABLE IF EXISTS `proveedor`;
DROP TABLE IF EXISTS `roles`;


/* PASO 2: Crear tablas en orden de dependencia (padres primero) 
  Tablas que NO dependen de ninguna otra.
*/

/*Table structure for table `categoria_material` */

CREATE TABLE `categoria_material` (
  `id_categoria` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre_categoria` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `descripcion` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id_categoria`),
  UNIQUE KEY `uk_nombre_categoria` (`nombre_categoria`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `categoria_material` */

/*Table structure for table `evento` */

CREATE TABLE `evento` (
  `id_evento` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre_evento` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `fecha` date DEFAULT NULL,
  `hora` time DEFAULT NULL,
  `descripcion` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  `notas_internas` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  `plantilla` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id_evento`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `evento` */

insert  into `evento`(`id_evento`,`nombre_evento`,`fecha`,`hora`,`descripcion`,`notas_internas`,`plantilla`) values 
(1,'Evento de Prueba Creado','2025-10-22','14:30:00','Esta es una prueba de calendario',NULL,NULL),
(2,'Prueba Definitiva','2025-10-22','15:00:00','Debería aparecer el 22',NULL,NULL),
(3,'caca','2025-11-17','10:30:00','ir a hacer caca','caca',NULL);

/*Table structure for table `proveedor` */

CREATE TABLE `proveedor` (
  `id_proveedor` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre_proveedor` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `contacto` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `telefono` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `observaciones` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  PRIMARY KEY (`id_proveedor`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `proveedor` */

/*Table structure for table `roles` */

CREATE TABLE `roles` (
  `id_rol` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `descripcion` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id_rol`),
  UNIQUE KEY `uk_nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `roles` */

insert  into `roles`(`id_rol`,`nombre_rol`,`descripcion`) values 
(1,'Admin','Acceso total al sistema'),
(2,'Technician','Acceso a eventos y materiales');

/* PASO 3: Crear tablas 'hijas' 
  Tablas que SÍ dependen de las anteriores.
*/

/*Table structure for table `material` (Depende de `categoria_material`) */

CREATE TABLE `material` (
  `id_material` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre_material` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `descripcion_material` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  `umbral_minimo` int unsigned DEFAULT '0',
  `cantidad` int unsigned NOT NULL DEFAULT '0',
  `estado` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `categoria_id` int unsigned NOT NULL,
  PRIMARY KEY (`id_material`),
  KEY `categoria_id` (`categoria_id`),
  CONSTRAINT `material_ibfk_1` FOREIGN KEY (`categoria_id`) REFERENCES `categoria_material` (`id_categoria`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `material` */

/*Table structure for table `usuario` (Depende de `roles`) */

CREATE TABLE `usuario` (
  `id_usuario` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `apellido` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `rol_id` int unsigned NOT NULL,
  `foto_perfil` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `uk_email` (`email`),
  KEY `fk_rol` (`rol_id`),
  CONSTRAINT `fk_rol` FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id_rol`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `usuario` */

insert  into `usuario`(`id_usuario`,`nombre`,`apellido`,`email`,`password`,`rol_id`,`foto_perfil`) values 
(1,'Admin','Meka','meka@gmail.com','$2b$10$Iyqh12A9Vl9kEVZ9SPXB8.ffa6XJmOJ5l7419yEribpP5X0xy0NHK',1,'profile-1761098679690-668661619.jpg'),
(3,'Miguel','Herrera','miguel@gmail.com','$2b$10$eSbGSNrm9RhqWTjt30prteJriViwOceRQmI3HoBCD0L6VhKogoUPW',2,NULL),
(4,'Tecnico','Prueba','tecnicoprueba@gmail.com','$2b$10$WgsYjmd9DGXxhRHyc1Tx0.PQNcSwa3dwPzW2kmpSTMF/P3lIS6H32',2,NULL);

/* PASO 4: Crear tablas 'nietas' 
  Tablas que dependen de las 'hijas' creadas en el paso 3.
*/

/*Table structure for table `historial_movimiento` (Depende de `material` y `evento`) */

CREATE TABLE `historial_movimiento` (
  `id_movimiento` int unsigned NOT NULL AUTO_INCREMENT,
  `cantidad` int unsigned NOT NULL,
  `fecha_movimiento` datetime NOT NULL,
  `tipo_movimiento` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `observaciones` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  `material_id` int unsigned NOT NULL,
  `evento_id` int unsigned NOT NULL,
  PRIMARY KEY (`id_movimiento`),
  KEY `material_id` (`material_id`),
  KEY `evento_id` (`evento_id`),
  CONSTRAINT `historial_movimiento_ibfk_1` FOREIGN KEY (`material_id`) REFERENCES `material` (`id_material`),
  CONSTRAINT `historial_movimiento_ibfk_2` FOREIGN KEY (`evento_id`) REFERENCES `evento` (`id_evento`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `historial_movimiento` */


/*Table structure for table `material_evento` (Depende de `material` y `evento`) */

CREATE TABLE `material_evento` (
  `material_id` int unsigned NOT NULL,
  `evento_id` int unsigned NOT NULL,
  `cantidad_asignada` int unsigned NOT NULL,
  `estado_devolucion` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT 'Pendiente',
  PRIMARY KEY (`material_id`,`evento_id`),
  KEY `evento_id` (`evento_id`),
  CONSTRAINT `material_evento_ibfk_1` FOREIGN KEY (`material_id`) REFERENCES `material` (`id_material`) ON DELETE CASCADE,
  CONSTRAINT `material_evento_ibfk_2` FOREIGN KEY (`evento_id`) REFERENCES `evento` (`id_evento`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `material_evento` */

/*Table structure for table `reporte` (Depende de `usuario`) */

CREATE TABLE `reporte` (
  `id_reporte` int unsigned NOT NULL AUTO_INCREMENT,
  `tipo_reporte` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `formato` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `fecha_generacion` datetime NOT NULL,
  `usuario_id` int unsigned NOT NULL,
  PRIMARY KEY (`id_reporte`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `reporte_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

/*Data for the table `reporte` */


/* PASO 5: Restaurar configuraciones de SQL
*/

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;