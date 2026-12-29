<?php

function estadisticasEvento(int $id): array
{
    $e = eventoGestionable($id, 'estadisticas');
    $uid = usuarioActual();
    $ahora = date('Y-m-d H:i:s');
    $hoy = substr($ahora, 0, 10);
    // Entrada.fecha es TIMESTAMP. Agruparla en el horario de Uruguay, como las validaciones.
    $zona = consulta('SELECT @@session.time_zone')->fetchColumn();
    consulta('SET time_zone = ?', [date('P')]);
    try {
        $visitas = consulta(
            'SELECT dia,COUNT(*) FROM VisitaEvento WHERE id_evento=? AND dia<=? GROUP BY dia ORDER BY dia',
            [$id, $hoy],
        )->fetchAll(PDO::FETCH_KEY_PAIR);
        $emisiones = consulta(
            'SELECT DATE(fecha) dia,COUNT(*) FROM Entrada WHERE id_evento=? AND fecha<=? GROUP BY dia ORDER BY dia',
            [$id, $ahora],
        )->fetchAll(PDO::FETCH_KEY_PAIR);
        $ingresos = consulta(
            "SELECT DATE(usada) dia,HOUR(usada) hora,COUNT(*) cantidad FROM Entrada
            WHERE id_evento=? AND fecha<=? AND usada<=? GROUP BY dia,hora ORDER BY dia,hora",
            [$id, $ahora, $ahora],
        )->fetchAll(PDO::FETCH_ASSOC);
        $entradas = consulta(
            "SELECT COALESCE(SUM(CASE WHEN modo='demostracion' THEN importe ELSE 0 END),0) importe,
            COUNT(CASE WHEN modo='gratis' THEN 1 END) gratis FROM Entrada WHERE id_evento=? AND fecha<=?",
            [$id, $ahora],
        )->fetch(PDO::FETCH_ASSOC);
        $entradas['cantidad'] = array_sum($emisiones);
        $entradas['validadas'] = array_sum(array_column($ingresos, 'cantidad'));
        $participacion = consulta(
            'SELECT estado,COUNT(*) cantidad FROM Participacion WHERE id_evento=? GROUP BY estado',
            [$id],
        )->fetchAll(PDO::FETCH_ASSOC);
        $cupones = cuponesEvento($id, $ahora);
        $comentarios = consulta(
            "SELECT c.texto,c.fecha,u.username FROM Comentario c JOIN Usuario u ON u.id_usuario=c.id_usuario
            WHERE c.id_evento=? AND c.visible=1 AND NOT EXISTS(SELECT 1 FROM RelacionUsuario r WHERE r.tipo='bloquear'
            AND ((r.origen=? AND r.destino=c.id_usuario) OR (r.destino=? AND r.origen=c.id_usuario)))
            ORDER BY c.fecha DESC,c.id DESC LIMIT 3",
            [$id, $uid, $uid],
        )->fetchAll(PDO::FETCH_ASSOC);
        $fotos = consulta(
            'SELECT f.id,f.descripcion FROM FotoEvento f WHERE f.id_evento=? AND ' .
                condicionFotosVisibles() .
                "
            ORDER BY f.fecha DESC,f.id DESC LIMIT 6",
            [$id],
        )->fetchAll(PDO::FETCH_ASSOC);
        return [
            'evento' => fichaGestionEvento($e),
            'hoy' => $hoy,
            'visitas' => array_sum($visitas),
            'entradas' => $entradas,
            'participacion' => $participacion,
            'guardados' => (int) consulta('SELECT COUNT(*) FROM EventoFavorito WHERE id_evento=?', [
                $id,
            ])->fetchColumn(),
            'puntuaciones' => consulta(
                'SELECT estrellas,COUNT(*) FROM Valoracion WHERE id_evento=? GROUP BY estrellas',
                [$id],
            )->fetchAll(PDO::FETCH_KEY_PAIR),
            'cupones' => $cupones,
            'comentarios' => $comentarios,
            'fotos' => $fotos,
            'actividad' => compact('visitas', 'emisiones', 'ingresos'),
        ];
    } finally {
        consulta('SET time_zone = ?', [$zona]);
    }
}
