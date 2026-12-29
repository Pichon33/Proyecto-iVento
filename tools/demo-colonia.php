<?php
// Genera SQL para revisar e importar solo en la muestra. No abre conexiones.
if (PHP_SAPI !== 'cli') {
    exit();
}
require_once __DIR__ . '/../src/models/territorio.php';

function datosMuestra(string $archivo): array
{
    return json_decode(file_get_contents(__DIR__ . '/../' . $archivo), true, 512, JSON_THROW_ON_ERROR);
}

function textoMuestra(string $valor): string
{
    // Literales compatibles con las dos intercalaciones del hosting.
    return 'CONVERT(0x' . bin2hex($valor) . ' USING utf8mb4) COLLATE utf8mb4_unicode_ci';
}

function generarMuestra(string $fecha): string
{
    $eventos = datosMuestra('database/demo-colonia.json');
    $centros = datosMuestra('public/data/centros-colonia.json');
    $hoy = new DateTimeImmutable($fecha, new DateTimeZone('America/Montevideo'));
    if (count($eventos) !== 25) {
        throw new RuntimeException('Se esperaban 25 eventos.');
    }
    $sql = [
        '-- Solo con respaldo verificado. Reemplaza los eventos de la muestra y sus interacciones.',
        'SET NAMES utf8mb4',
        'START TRANSACTION',
    ];
    // Los cuatro perfiles ya existen en la muestra anterior. No crear ni modificar usuarios.
    for ($i = 0; $i < 4; $i++) {
        $sql[] = "SET @u$i=(SELECT id_usuario FROM Usuario WHERE email='presentacion-20261018-$i@example.invalid')";
    }
    $sql[] = 'SET @listo=(@u0 IS NOT NULL AND @u1 IS NOT NULL AND @u2 IS NOT NULL AND @u3 IS NOT NULL)';
    $sql[] = "DELETE FROM Reporte WHERE @listo AND ((tipo='evento' AND destino IN (SELECT id_evento FROM Evento))
        OR (tipo='comentario' AND destino IN (SELECT id FROM Comentario))
        OR (tipo='foto' AND destino IN (SELECT id FROM FotoEvento)))";
    foreach (['EventoFavorito', 'Recorrido', 'CorteCalle'] as $tabla) {
        $sql[] = "DELETE FROM $tabla WHERE @listo AND id_evento IN (SELECT id_evento FROM Evento)";
    }
    $sql[] = 'DELETE FROM Evento WHERE @listo';
    $puntos = [];
    foreach ($eventos as $i => $e) {
        $ciudad = $e['ciudad'];
        [$lat, $lng] = $centros[$ciudad];
        $n = $puntos[$ciudad] ?? 0;
        $puntos[$ciudad] = $n + 1;
        $lat += 0.0015 * $n;
        $lng += 0.001 * ($n % 3);
        if (!dentroDeUruguay($lat, $lng)) {
            throw new RuntimeException("Punto fuera del país en $ciudad");
        }
        $imagen = 'public/img/demo/' . $e['imagen'] . '.jpg';
        if (!is_file(__DIR__ . '/../' . $imagen)) {
            throw new RuntimeException("Falta $imagen");
        }
        $dia = $hoy->modify($e['dia'] . ' days')->format('Y-m-d');
        $inicio = $e['hora'] . ':00';
        $fin = $e['hora'] + 3 . ':00';
        $precio = $e['precio'];
        $cupo = 30 + 10 * ($i % 9);
        $titulo = textoMuestra($e['titulo'] . ' · Demo');
        $descripcion = textoMuestra(
            "Evento ficticio de demostración. Ubicación aproximada y portada ilustrativa.\n\n" .
                $e['descripcion'],
        );
        $categoria = textoMuestra($e['categoria']);
        $localidad = textoMuestra($ciudad);
        $lugar = textoMuestra(
            ['Espacio cultural', 'Paseo local', 'Plaza de encuentro', 'Parque abierto', 'Centro barrial'][
                $i % 5
            ] . ' (demo)',
        );
        $sql[] = "INSERT INTO Categoria(nombre,tipo) SELECT $categoria,'Evento' WHERE @listo AND NOT EXISTS(SELECT 1 FROM Categoria WHERE nombre=$categoria)";
        $sql[] = "SET @cat=(SELECT MIN(id_categoria) FROM Categoria WHERE nombre=$categoria)";
        $sql[] = "INSERT INTO Ubicacion(nombre_lugar,direccion,latitud,longitud) SELECT $lugar,$localidad,$lat,$lng WHERE @listo";
        $sql[] = "INSERT INTO Evento(titulo,descripcion,fecha,hora,fecha_fin,hora_fin,tipo_publicacion,precio_uyu,edad_minima,estado,imagen,latitud,longitud,id_categoria,id_ubicacion,id_usuario)
            SELECT $titulo,$descripcion,'$dia','$inicio','$dia','$fin','Evento',$precio,0,'Aprobado','$imagen',$lat,$lng,@cat,LAST_INSERT_ID(),@u0 WHERE @listo";
        $sql[] = 'SET @evento=LAST_INSERT_ID()';
        $sql[] =
            "INSERT INTO EventoExtra(id_evento,cupo,visibilidad,codigo,ciudad) SELECT @evento,$cupo,'publico','" .
            bin2hex(random_bytes(12)) .
            "',$localidad WHERE @listo";
        $sql[] = "INSERT INTO Colaborador(id_evento,id_usuario,rol,permisos,desde) SELECT @evento,@u3,'Control de acceso','acceso',DATE_SUB('$dia',INTERVAL 40 DAY) WHERE @listo";
        $sql[] = "INSERT INTO ActividadEquipo(id_evento,actor,accion,detalle,fecha) SELECT @evento,@u3,'respuesta','aceptó la invitación de Control de acceso',DATE_SUB('$dia',INTERVAL 40 DAY) WHERE @listo";
        $sql[] = 'INSERT INTO EventoFavorito(id_usuario,id_evento) SELECT @u1,@evento WHERE @listo';
        $sql[] =
            "INSERT INTO Participacion(id_usuario,id_evento,estado) SELECT @u1,@evento,'voy' WHERE @listo UNION ALL SELECT @u2,@evento,'interesa' WHERE @listo";
        $pasado = $e['dia'] < 0;
        $comentario = textoMuestra(
            $pasado
                ? '[Demo] ¡Gracias por la jornada! Me encantaría que se repita.'
                : '[Demo] Me sumo con amigos. ¿Alguien más va desde el centro?',
        );
        $sql[] = "INSERT INTO Comentario(id_usuario,id_evento,texto) SELECT @u1,@evento,$comentario WHERE @listo";
        $usada = $pasado ? "'$dia $inicio'" : 'NULL';
        $importe = $precio * 0.75;
        $modo = $precio ? 'demostracion' : 'gratis';
        $emision = $pasado ? "DATE_SUB('$dia', INTERVAL 2 DAY)" : 'DATE_SUB(NOW(), INTERVAL 1 DAY)';
        $sql[] =
            "INSERT INTO Entrada(id_usuario,id_evento,token,importe,modo,usada,fecha) SELECT @u1,@evento,'" .
            bin2hex(random_bytes(24)) .
            "',$importe,'$modo',$usada,$emision WHERE @listo";
        if ($precio) {
            $sql[] = "INSERT INTO Cupon(id_evento,codigo,descuento,max_usos,usos,vence) SELECT @evento,'VERANO25',25,20,1,'$dia $fin' WHERE @listo";
            $sql[] = "INSERT INTO CanjeCupon(id_cupon,codigo,descuento,precio_original,importe,fecha) SELECT LAST_INSERT_ID(),'VERANO25',25,$precio,$importe,$emision WHERE @listo";
            $sql[] =
                "INSERT INTO Cupon(id_evento,codigo,descuento,pausado) SELECT @evento,'AMIGOS50',50,1 WHERE @listo";
        }
        if ($pasado) {
            $sql[] =
                'INSERT INTO Valoracion(id_usuario,id_evento,estrellas) SELECT @u1,@evento,5 WHERE @listo UNION ALL SELECT @u2,@evento,4 WHERE @listo';
            $sql[] = "INSERT INTO Asistencia(id_usuario,id_evento,distancia_m,fecha) SELECT @u1,@evento,50,'$dia $inicio' WHERE @listo";
            $sql[] = "INSERT INTO ActividadEquipo(id_evento,actor,accion,detalle,fecha) SELECT @evento,@u3,'entrada','validó entradas','$dia $inicio' WHERE @listo";
        }
        $diaBase = $pasado ? $dia : $hoy->format('Y-m-d');
        $sql[] = "INSERT INTO VisitaEvento(id_evento,visitante,dia)
            SELECT @evento,CONCAT('demo-',v.n),DATE_SUB('$diaBase',INTERVAL d.n DAY)
            FROM (SELECT 0 n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6) d
            CROSS JOIN (SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5) v
            WHERE @listo AND v.n<=1+MOD($i+3*d.n,5)";
    }
    $sql[] =
        'SELECT @listo AS perfiles_encontrados,COUNT(*) AS eventos,COUNT(DISTINCT ciudad) AS ciudades FROM EventoExtra';
    $sql[] = 'COMMIT';
    return implode(";\n", $sql) . ";\n";
}

if (realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    date_default_timezone_set('America/Montevideo');
    echo generarMuestra(date('Y-m-d'));
}
