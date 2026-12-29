<?php
// Prueba aislada: nunca escribe en ivento ni en el hosting.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit();
}
$pdo = new PDO('mysql:host=localhost;charset=utf8mb4', 'root', '', [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
]);
$base = 'qa_demo_' . bin2hex(random_bytes(6));
function ejecutarDemo(PDO $pdo, string $sql): void
{
    $s = $pdo->query($sql);
    while ($s->nextRowset()) {
    }
    $s->closeCursor();
}
try {
    $pdo->exec("CREATE DATABASE `$base` CHARACTER SET utf8mb4");
    $pdo->exec("USE `$base`");
    $schema = file_get_contents(__DIR__ . '/../database/database.sql');
    $schema = preg_replace('/CREATE DATABASE IF NOT EXISTS ivento;|USE ivento;/', '', $schema);
    ejecutarDemo($pdo, $schema);
    // El hosting conserva unicode_ci en las tablas antiguas y general_ci en las nuevas.
    foreach (
        [
            'Usuario',
            'Organizador',
            'Administrador',
            'Categoria',
            'Ubicacion',
            'Evento',
            'Recorrido',
            'CorteCalle',
            'PerfilUsuario',
            'EventoFavorito',
        ]
        as $tabla
    ) {
        $pdo->exec("ALTER TABLE `$tabla` CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    }
    foreach (['funciones_sociales.sql', 'seguridad.sql'] as $archivo) {
        ejecutarDemo($pdo, file_get_contents(__DIR__ . '/../database/' . $archivo));
    }
    $pdo->exec(
        "INSERT INTO Usuario(username,email,password) VALUES('Cuenta conservada','conservar@example.invalid','!sin-acceso'); INSERT INTO Categoria(nombre) VALUES('Anterior'); INSERT INTO Ubicacion(nombre_lugar,direccion) VALUES('Anterior','Anterior'); INSERT INTO Evento(titulo,fecha,hora,id_usuario,id_categoria,id_ubicacion) VALUES('Anterior','2026-10-01','10:00',1,1,1); INSERT INTO Comentario(id_usuario,id_evento,texto) VALUES(1,1,'Anterior'); INSERT INTO EventoFavorito VALUES(1,1); INSERT INTO Recorrido(id_evento) VALUES(1)",
    );
    ejecutarDemo($pdo, file_get_contents(__DIR__ . '/../database/presentacion-demo.sql'));
    $esperados = [
        'Evento' => 10,
        'Usuario' => 5,
        'Comentario' => 12,
        'Valoracion' => 4,
        'Asistencia' => 4,
        'EventoFavorito' => 20,
        'Participacion' => 20,
        'Recorrido' => 1,
    ];
    foreach ($esperados as $tabla => $cantidad) {
        $actual = (int) $pdo->query("SELECT COUNT(*) FROM `$tabla`")->fetchColumn();
        if ($actual !== $cantidad) {
            throw new RuntimeException("$tabla: $actual != $cantidad");
        }
        echo "$tabla: $actual OK\n";
    }
    if (
        (int) $pdo
            ->query(
                "SELECT COUNT(*) FROM Participacion WHERE estado NOT IN ('voy','interesa','espera','no-voy')",
            )
            ->fetchColumn() !== 0
    ) {
        throw new RuntimeException(
            'La Demo contiene estados de participación que la aplicación no reconoce',
        );
    }
    echo "Estados de participación compatibles con la agenda: OK\n";
    $pdo->exec("UPDATE Participacion SET estado='interesado' WHERE estado='interesa' LIMIT 1");
    ejecutarDemo($pdo, file_get_contents(__DIR__ . '/../database/funciones_sociales.sql'));
    ejecutarDemo($pdo, file_get_contents(__DIR__ . '/../database/funciones_sociales.sql'));
    if (
        (int) $pdo->query("SELECT COUNT(*) FROM Participacion WHERE estado='interesa'")->fetchColumn() !==
            10 ||
        (int) $pdo->query("SELECT COUNT(*) FROM Participacion WHERE estado='voy'")->fetchColumn() !== 10
    ) {
        throw new RuntimeException('La migración no conserva las participaciones existentes');
    }
    echo "Migración repetible del estado antiguo sin perder participaciones: OK\n";
    if ((int) $pdo->query("SELECT COUNT(*) FROM Evento WHERE fecha>'2026-10-18'")->fetchColumn() !== 8) {
        throw new RuntimeException('Fechas incorrectas');
    }
    if (
        (int) $pdo->query("SELECT COUNT(*) FROM EventoExtra WHERE ciudad='Juan Lacaze'")->fetchColumn() !==
        10
    ) {
        throw new RuntimeException('Ciudades incorrectas');
    }
    if (
        (int) $pdo
            ->query("SELECT COUNT(*) FROM Usuario WHERE email='conservar@example.invalid'")
            ->fetchColumn() !== 1
    ) {
        throw new RuntimeException('Cuenta previa eliminada');
    }
    echo "Fechas, ciudad, cascadas y cuenta previa: OK\n";
    require __DIR__ . '/../tools/demo-colonia.php';
    $cuentas = $pdo->query('SELECT * FROM Usuario ORDER BY id_usuario')->fetchAll(PDO::FETCH_ASSOC);
    $muestra = generarMuestra('2026-12-29');
    foreach ([1, 2] as $vuelta) {
        ejecutarDemo($pdo, $muestra);
        $verificaciones = [
            'SELECT COUNT(*) FROM Evento' => 25,
            "SELECT COUNT(*) FROM Evento WHERE fecha >= '2026-12-29'" => 21,
            'SELECT COUNT(*) FROM Entrada WHERE usada IS NOT NULL' => 4,
            'SELECT COUNT(DISTINCT ciudad) FROM EventoExtra' => 11,
            'SELECT COUNT(*) FROM Colaborador' => 25,
            'SELECT COUNT(*) FROM VisitaEvento' => 525,
            'SELECT COUNT(*) FROM Valoracion' => 8,
            'SELECT COUNT(*) FROM Comentario' => 25,
            'SELECT COUNT(*) FROM CanjeCupon' => (int) $pdo
                ->query('SELECT COUNT(*) FROM Evento WHERE precio_uyu>0')
                ->fetchColumn(),
        ];
        foreach ($verificaciones as $consulta => $esperado) {
            $actual = (int) $pdo->query($consulta)->fetchColumn();
            if ($actual !== $esperado) {
                throw new RuntimeException("$consulta devolvió $actual, se esperaba $esperado");
            }
        }
        if (
            $cuentas !==
            $pdo->query('SELECT * FROM Usuario ORDER BY id_usuario')->fetchAll(PDO::FETCH_ASSOC)
        ) {
            throw new RuntimeException('Se alteraron las cuentas.');
        }
        echo "Muestra $vuelta verificada. 25 eventos y cuentas intactas.\n";
    }
} finally {
    if (preg_match('/^qa_demo_[a-f0-9]{12}$/', $base)) {
        $pdo->exec("DROP DATABASE IF EXISTS `$base`");
    }
}
