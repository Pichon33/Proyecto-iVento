<?php
require_once __DIR__ . '/eventos.php';

// El selector de la portada solo afecta a esta visita. Nunca actualiza la cuenta.
function ciudadInicio(array $parametros): ?string
{
    $valor = $parametros['ciudad'] ?? null;
    if ($valor === '') {
        return null;
    }
    return is_string($valor) && isset(CIUDADES_PERFIL[$valor]) ? $valor : ciudadPerfilActual();
}

function ciudadEventoInicio(array $evento): string
{
    return trim($evento['ciudad']) ?: preg_replace('/ \(aprox\.\)$/u', '', $evento['ciudad_tarjeta'] ?? '');
}

// Solo se exponen los campos de las tarjetas, incluso cuando quien navega administra el sitio.
function tarjetaInicio(array $evento): array
{
    return array_intersect_key(
        $evento,
        array_flip([
            'id_evento',
            'titulo',
            'categoria',
            'estado',
            'fecha',
            'fecha_fin',
            'hora',
            'precio_uyu',
            'imagen',
            'ciudad',
            'ciudad_tarjeta',
            'nombre_lugar',
            'favorito',
            'pasado',
            'asistentes',
            'valoracion',
        ]),
    );
}

function portadaInicio(?string $ciudad): array
{
    $uid = usuarioActual();
    $ahora = date('Y-m-d H:i:s');
    $fin = "TIMESTAMP(COALESCE(e.fecha_fin,e.fecha),COALESCE(e.hora_fin,'23:59:59'))";
    $publicos = " AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0
        AND COALESCE(x.visibilidad,'publico')='publico'";
    $proximos = $publicos . " AND $fin>=?";
    $prioridad = '';
    $valores = [$ahora];
    if ($ciudad !== null) {
        $prioridad = '(' . ciudadCatalogoSql() . '=?) DESC,';
        $valores[] = $ciudad;
    }
    $intereses = interesesCatalogo();
    $afinidad = '';
    if ($intereses) {
        $afinidad = '(c.nombre IN (' . implode(',', array_fill(0, count($intereses), '?')) . ')) DESC,';
        array_push($valores, ...$intereses);
    }
    $cronologico = 'e.fecha,e.hora,e.id_evento';
    $seleccion = listarEventos(
        $proximos,
        $valores,
        5,
        0,
        $prioridad . $afinidad . "asistentes DESC,valoracion DESC,$cronologico",
    );
    $archivo = !$seleccion;
    $cerca = [];
    $recomendacion = null;
    $locales = false;
    if ($archivo) {
        $seleccion = listarEventos(
            $publicos . " AND $fin<?",
            $ciudad ? [$ahora, $ciudad] : [$ahora],
            5,
            0,
            $prioridad . 'e.fecha DESC,e.hora DESC,e.id_evento DESC',
        );
    } else {
        $locales = $ciudad !== null && ciudadEventoInicio($seleccion[0]) === $ciudad;
        // Bruno pondera los gustos antes de la popularidad y desempata por fecha.
        $candidatos = listarEventos($proximos, $valores, 8, 0, $prioridad . $afinidad . $cronologico);
        $recomendacion = $candidatos[0] ?? null;
        // Reservar los primeros destacados y repartir el resto sin repetir tarjetas.
        $reservados = array_column(
            array_slice($seleccion, 0, min(3, max(2, count($candidatos) - 3))),
            'id_evento',
        );
        $cerca = array_slice(
            array_filter($candidatos, fn($e) => !in_array($e['id_evento'], $reservados, true)),
            0,
            3,
        );
        $usados = array_column($cerca, 'id_evento');
        $seleccion = array_values(
            array_filter($seleccion, fn($e) => !in_array($e['id_evento'], $usados, true)),
        );
    }

    $cercaLocal = $locales && $cerca && ciudadEventoInicio($cerca[0]) === $ciudad;
    $planes = [];
    if ($uid) {
        $planes = listarEventos(
            " AND e.estado='Aprobado' AND COALESCE(x.cancelado,0)=0 AND $fin>=?
            AND (EXISTS(SELECT 1 FROM Entrada t WHERE t.id_evento=e.id_evento AND t.id_usuario=?)
              OR EXISTS(SELECT 1 FROM Participacion p WHERE p.id_evento=e.id_evento AND p.id_usuario=? AND p.estado='voy'))",
            [$ahora, $uid, $uid],
            3,
        );
    }
    $categorias = consulta('SELECT DISTINCT nombre FROM Categoria ORDER BY nombre')->fetchAll(
        PDO::FETCH_COLUMN,
    );
    $principales = [
        'Música',
        'Deporte',
        'Arte y cultura',
        'Gastronomía',
        'Tecnología y gaming',
        'Ferias y mercados',
    ];
    $categorias = array_merge(
        array_intersect($principales, $categorias),
        array_diff($categorias, $principales),
    );
    return [
        'destacados' => array_map('tarjetaInicio', $seleccion),
        'cerca' => array_map('tarjetaInicio', $cerca),
        'archivo' => $archivo,
        'locales' => $locales,
        'cercaLocal' => $cercaLocal,
        'categorias' => $categorias,
        'bruno' => $recomendacion ? tarjetaInicio($recomendacion) : null,
        'afin' => $recomendacion && in_array($recomendacion['categoria'], $intereses, true),
        'planes' => array_map('tarjetaInicio', $planes),
    ];
}
