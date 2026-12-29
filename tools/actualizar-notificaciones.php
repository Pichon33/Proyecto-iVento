<?php
// Ampliación aditiva para instalaciones existentes. No modifica los avisos guardados.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit();
}
require_once __DIR__ . '/../database/db.php';
foreach (
    [
        'Notificacion' => [
            'clase' => "VARCHAR(24) NOT NULL DEFAULT ''",
            'actor' => 'INT NULL',
            'comentario' => 'INT NULL',
            'archivada' => 'TINYINT NOT NULL DEFAULT 0',
            'eliminada' => 'DATETIME NULL',
        ],
        'PerfilExtra' => ['silenciados' => "VARCHAR(200) NOT NULL DEFAULT ''"],
    ]
    as $tabla => $columnas
) {
    $actuales = $pdo->query("SHOW COLUMNS FROM $tabla")->fetchAll(PDO::FETCH_COLUMN);
    $cambios = [];
    foreach ($columnas as $campo => $definicion) {
        if (!in_array($campo, $actuales, true)) {
            $cambios[] = "ADD COLUMN $campo $definicion";
        }
    }
    if (
        $tabla === 'Notificacion' &&
        !$pdo->query("SHOW INDEX FROM Notificacion WHERE Key_name='bandeja_usuario'")->fetch()
    ) {
        $cambios[] = 'ADD INDEX bandeja_usuario(id_usuario,archivada,eliminada,fecha,id)';
    }
    if ($cambios) {
        $pdo->exec("ALTER TABLE $tabla " . implode(', ', $cambios));
    }
}
echo "Estructura de notificaciones actualizada.\n";
