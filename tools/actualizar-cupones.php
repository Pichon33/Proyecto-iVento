<?php
// Aplicar solo la ampliación de cupones a instalaciones existentes.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit();
}
require_once __DIR__ . '/../database/db.php';
if (!$pdo->query("SHOW COLUMNS FROM Cupon LIKE 'pausado'")->fetch()) {
    $pdo->exec('ALTER TABLE Cupon ADD pausado TINYINT NOT NULL DEFAULT 0');
}
$sql = file_get_contents(__DIR__ . '/../database/funciones_sociales.sql');
if (!preg_match('/CREATE TABLE IF NOT EXISTS CanjeCupon \([^;]+;/', $sql, $tabla)) {
    throw new RuntimeException('No se encontró la definición del historial de cupones.');
}
$pdo->exec($tabla[0]);
echo "Cupones e historial de descuentos disponibles.\n";
