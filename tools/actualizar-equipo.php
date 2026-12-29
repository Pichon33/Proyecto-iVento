<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit();
}
require_once __DIR__ . '/../database/db.php';
$sql = file_get_contents(__DIR__ . '/../database/funciones_sociales.sql');
if (
    !preg_match('/CREATE TABLE IF NOT EXISTS ActividadEquipo \([^;]+;/', $sql, $actividad) ||
    !preg_match('/CREATE TABLE IF NOT EXISTS Colaborador \(\s*(.*?)\s*id_usuario INT/s', $sql, $campos)
) {
    throw new RuntimeException('Falta la definición del equipo.');
}
$existentes = $pdo->query('SHOW COLUMNS FROM Colaborador')->fetchAll(PDO::FETCH_COLUMN);
$cambios = [];
foreach (preg_split('/,\s*\n/', trim($campos[1], " \r\n,")) as $campo) {
    if (!in_array(explode(' ', $campo)[0], $existentes, true)) {
        $cambios[] = 'ADD ' . $campo;
    }
}
if ($cambios) {
    $pdo->exec('ALTER TABLE Colaborador ' . implode(',', $cambios));
}
$pdo->exec($actividad[0]);
echo "Gestión de colaboradores disponible.\n";
