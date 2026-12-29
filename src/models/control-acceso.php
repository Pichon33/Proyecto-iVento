<?php
// Una entrada y una respuesta "Voy" son independientes. Cada persona aparece una vez.
function personasDelEvento(int $id): array
{
    return consulta(
        "SELECT u.id_usuario,u.username,pf.avatar,
        COALESCE(p.estado,'') participacion,t.id entrada,t.usada ingreso,
        (a.id_usuario IS NOT NULL) confirmado
        FROM (
            SELECT id_usuario FROM Participacion WHERE id_evento=? AND estado IN ('voy','espera')
            UNION SELECT id_usuario FROM Entrada WHERE id_evento=?
        ) lista JOIN Usuario u ON u.id_usuario=lista.id_usuario
        LEFT JOIN PerfilUsuario pf ON pf.id_usuario=u.id_usuario
        LEFT JOIN Participacion p ON p.id_usuario=u.id_usuario AND p.id_evento=?
        LEFT JOIN Entrada t ON t.id_usuario=u.id_usuario AND t.id_evento=?
        LEFT JOIN Asistencia a ON a.id_usuario=u.id_usuario AND a.id_evento=?
        ORDER BY u.username,u.id_usuario",
        [$id, $id, $id, $id, $id],
    )->fetchAll(PDO::FETCH_ASSOC);
}

function controlDelEvento(int $id): array
{
    $e = eventoGestionable($id, 'acceso');
    return ['evento' => fichaGestionEvento($e), 'personas' => personasDelEvento($id)];
}

function exportarPuerta(int $id): void
{
    eventoGestionable($id, 'acceso');
    $personas = personasDelEvento($id);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="asistentes-' . $id . '.csv"');
    $salida = fopen('php://output', 'w');
    fwrite($salida, "\xEF\xBB\xBF");
    fputcsv(
        $salida,
        ['Nombre', 'Participación', 'Asistencia por ubicación', 'Entrada', 'Ingreso (Uruguay)'],
        ',',
        '"',
        '',
    );
    $estados = ['voy' => 'Anotado', 'espera' => 'En espera', 'interesa' => 'Interesado'];
    foreach ($personas as $p) {
        $nombre = preg_match('/^\s*[=+@\-\t\r\n]/u', $p['username'])
            ? "'" . $p['username']
            : $p['username'];
        fputcsv(
            $salida,
            [
                $nombre,
                $estados[$p['participacion']] ?? 'Sin respuesta',
                $p['confirmado'] ? 'Sí' : 'No',
                !$p['entrada'] ? 'Sin entrada' : ($p['ingreso'] ? 'Validada' : 'Sin validar'),
                $p['ingreso'] ?? '',
            ],
            ',',
            '"',
            '',
        );
    }
    fclose($salida);
}
