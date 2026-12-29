<?php

// Con false, solo Administración puede consultar y resolver solicitudes existentes.
const CORTES_PUBLICOS = false;

global $pdo;
require_once __DIR__ . '/../database/db.php';
require_once __DIR__ . '/helpers.php';
actualizarSesionUsuario();
