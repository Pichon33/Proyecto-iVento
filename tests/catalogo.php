<?php
// PHP CLI y MariaDB. Los datos de esta conexión desaparecen al finalizar la prueba.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
session_save_path(sys_get_temp_dir());
require __DIR__.'/../src/models/eventos.php';
foreach (['Evento','EventoExtra','PerfilExtra','Usuario','PerfilUsuario','Categoria','Ubicacion',
    'Participacion','Recorrido','Colaborador','EventoFavorito','Asistencia','Valoracion','RelacionUsuario','Invitacion',
    'Entrada','PrivacidadPerfil','VisitaEvento','Comentario','FotoEvento','ListaEvento','Grupo','MiembroGrupo'] as $tabla) {
    $pdo->exec("CREATE TEMPORARY TABLE modelo_$tabla LIKE $tabla");
    $pdo->exec("CREATE TEMPORARY TABLE $tabla LIKE modelo_$tabla");
}
// Reproducir la combinación de intercalaciones de la demo en las tablas temporales.
$pdo->exec('ALTER TABLE Ubicacion CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
$pdo->exec('ALTER TABLE EventoExtra CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci');
function verificarCatalogo(bool $ok, string $prueba): void {
    if (!$ok) { throw new RuntimeException($prueba); }
}
$pdo->exec("INSERT INTO Categoria(id_categoria,nombre) VALUES(1,'Música'),(2,'Deporte')");
$pdo->exec("INSERT INTO PerfilExtra(id_usuario,intereses) VALUES(1,'Música, Teatro')");
$pdo->exec("INSERT INTO Usuario(id_usuario,username,email,password,rol) VALUES(1,'Público','p@example.invalid','prueba','Usuario'),(2,'Banda','b@example.invalid','prueba','Organizador')");
$pdo->exec("INSERT INTO Ubicacion(id_ubicacion,nombre_lugar,direccion,latitud,longitud) VALUES(1,'Plaza','Centro',-34.435,-57.43541)");
$hoy=new DateTimeImmutable('today');
$crear=function(int $id,int $categoria,int $desde,int $hasta,string $ciudad,bool $cancelado=false,string $acceso='publico') use ($hoy) {
    consulta("INSERT INTO Evento(id_evento,titulo,fecha,fecha_fin,hora,estado,id_usuario,id_categoria,id_ubicacion,precio_uyu)
        VALUES(?,?,?,?,'18:00','Aprobado',2,?,1,?)",[$id,'Plan '.$id,$hoy->modify("$desde days")->format('Y-m-d'),$hoy->modify("$hasta days")->format('Y-m-d'),$categoria,$id===2?100:0]);
    consulta('INSERT INTO EventoExtra(id_evento,ciudad,cancelado,visibilidad) VALUES(?,?,?,?)',[$id,$ciudad,(int)$cancelado,$acceso]);
};
$crear(1,1,-2,1,'Carmelo');
$crear(2,2,1,1,'Juan Lacaze');
$crear(3,2,-8,-5,'Carmelo');
$crear(4,1,1,1,'Carmelo',true);
$crear(5,2,1,1,'Carmelo',false,'privado');
$_SESSION=['user_id'=>1,'rol'=>'Usuario','ciudad'=>'Juan Lacaze'];
$inicio=['periodo'=>'auto','destacar'=>'1'];
$d=catalogoEventos($inicio);
verificarCatalogo($d['cuentas']===['proximos'=>2,'pasados'=>1] && $d['periodo']==='proximos','Separar activos, cancelados, privados y anteriores');
verificarCatalogo(array_column($d['destacados'],'id_evento')===[2,1],'Destacados públicos con la ciudad primero');
verificarCatalogo(catalogoEventos($inicio+['fecha'=>'hoy'])['total']===1,'Eventos en curso');
verificarCatalogo(catalogoEventos($inicio+['fecha'=>'manana'])['total']===2,'Mañana incluye eventos de varios días');
verificarCatalogo(catalogoEventos($inicio+['fecha'=>'manana','precio'=>'gratis'])['total']===1,'Combinar entrada y fecha');
verificarCatalogo(catalogoEventos($inicio+['grupo'=>'personal'])['eventos'][0]['id_evento']===1,'Recomendaciones por intereses');
verificarCatalogo(catalogoEventos($inicio+['grupo'=>'cerca'])['eventos'][0]['id_evento']===2,'Cerca según ciudad del perfil');
verificarCatalogo(catalogoEventos($inicio+['texto'=>'Juan Lacaze'])['total']===1,'Buscar ciudad');
verificarCatalogo(catalogoEventos($inicio+['texto'=>'Plan 3'])['periodo']==='pasados','Archivo automático');
verificarCatalogo(fechasCatalogo('finde',new DateTimeImmutable('2026-12-28'))===['2027-01-01','2027-01-03'],'Fin de semana entre años');
verificarCatalogo(fechasCatalogo('finde',new DateTimeImmutable('2027-01-03'))===['2027-01-03','2027-01-03'],'Domingo');
$actual=detallePublicacion(obtenerEvento(1));
verificarCatalogo($actual['en_curso'] && $actual['puede_confirmar'] && $actual['permite_seguir'] && !$actual['gestionar'],'Asistencia en curso y organizador');
verificarCatalogo(array_column(eventosRelacionados($actual),'id_evento')===[2],'No recomendar el mismo evento, finalizados, privados ni cancelados');
verificarCatalogo(!detallePublicacion(obtenerEvento(2))['puede_confirmar'],'No confirmar antes del plazo');
verificarCatalogo(!detallePublicacion(obtenerEvento(3))['puede_confirmar'] && !detallePublicacion(obtenerEvento(4))['puede_confirmar'],'No confirmar después del final o de una cancelación');
$pdo->exec("UPDATE EventoExtra SET cupo=1 WHERE id_evento=2");
$pdo->exec("INSERT INTO Entrada(id_usuario,id_evento,token,importe,modo) VALUES(1,2,'prueba',100,'demostracion')");
$pago=detallePublicacion(obtenerEvento(2));
verificarCatalogo($pago['tiene_entrada'] && $pago['entradas_agotadas'] && !$pago['asistentes'],'Entrada sin alterar participación');
guardarPrivacidad(2,array_replace(PRIVACIDAD_INICIAL,['seguidores'=>false]));
verificarCatalogo(!detallePublicacion(obtenerEvento(2))['permite_seguir'],'Respetar privacidad del organizador');
foreach(range(6,19) as $i) $crear($i,1,3,4,'Carmelo');
verificarCatalogo(array_column(eventosRelacionados($actual),'id_evento')===range(6,11),'Orden y límite de sugerencias');
$segunda=catalogoEventos($inicio+['pagina'=>2,'grupo'=>'personal']);
verificarCatalogo($segunda['total']===15 && count($segunda['eventos'])===3 && empty($segunda['destacados']),'Intereses antes de paginar');
$_SESSION=[];
verificarCatalogo(!detallePublicacion(obtenerEvento(2))['tiene_entrada'],'Visitante sin entrada personal');
verificarCatalogo(!catalogoEventos($inicio+['grupo'=>'personal'])['personalizado'],'Sin intereses no se atribuyen recomendaciones');
verificarCatalogo(catalogoEventos($inicio+['grupo'=>'cerca','ciudad'=>'Juan Lacaze'])['total']===1,'El visitante elige localidad');
$crear(20,1,1,1,'');
verificarCatalogo(catalogoEventos($inicio+['grupo'=>'cerca','ciudad'=>'Juan Lacaze'])['total']===2,'Incluir eventos anteriores con ciudad aproximada');
verificarCatalogo(catalogoEventos($inicio+['texto'=>'Juan Lacaze'])['total']===2,'Buscar una ciudad aproximada');
$pdo->exec("INSERT INTO Valoracion(id_usuario,id_evento,estrellas) VALUES(1,1,4),(2,1,5)");
$_SERVER['REQUEST_METHOD']='GET';
$_GET=['accion'=>'evento','id'=>1];
$_SESSION=['user_id'=>1,'rol'=>'Usuario'];
ob_start();
require __DIR__.'/../src/controllers/api.php';
$ficha=json_decode(ob_get_clean(),true,512,JSON_THROW_ON_ERROR);
verificarCatalogo(isset($ficha['evento']) && (int)$ficha['puntuaciones'][4]===1 && (int)$ficha['puntuaciones'][5]===1,'Distribución de valoraciones por la API');
verificarCatalogo(count($ficha['relacionados'])===6 && $ficha['evento']['mi_valoracion']===4 && !isset($ficha['evento']['codigo']),'Ficha y sugerencias sin datos de gestión');
// La portada nunca muestra borradores, cancelados o eventos privados en sus carruseles.
require_once __DIR__.'/../src/models/inicio.php';
$_SESSION=['user_id'=>1,'rol'=>'Administrador','ciudad'=>'Juan Lacaze'];
verificarCatalogo(ciudadInicio([])==='Juan Lacaze' && ciudadInicio(['ciudad'=>'Salto'])==='Juan Lacaze','Ciudad predeterminada y región válida');
verificarCatalogo(ciudadInicio(['ciudad'=>'Carmelo'])==='Carmelo' && ciudadInicio(['ciudad'=>''])===null && ciudadPerfilActual()==='Juan Lacaze','Explorar otra localidad sin guardar en la cuenta');
$crear(21,1,2,2,'Juan Lacaze');
$pdo->exec("UPDATE Evento SET estado='Pendiente' WHERE id_evento=21");
$pdo->exec("INSERT INTO EventoFavorito(id_usuario,id_evento) VALUES(1,20)");
$pdo->exec("INSERT INTO Participacion(id_usuario,id_evento,estado) VALUES(1,1,'voy')");
$p=portadaInicio('Juan Lacaze');
$ids=array_column(array_merge($p['destacados'],$p['cerca']),'id_evento');
verificarCatalogo($p['locales'] && !$p['archivo'] && $p['destacados'][0]['id_evento']===20 && $p['destacados'][0]['favorito'],'La localidad y los gustos tienen prioridad, incluido el estado de guardado');
verificarCatalogo($p['bruno']['id_evento']===20 && $p['afin'],'Bruno elige la categoría del perfil');
verificarCatalogo(!isset($p['destacados'][0]['codigo']) && !isset($p['destacados'][0]['id_usuario']),'No se exponen campos de administración');
verificarCatalogo(count($ids)===count(array_unique($ids)) && !array_intersect($ids,[3,4,5,21]),'Portada sin duplicados ni eventos no publicados');
verificarCatalogo(array_column($p['planes'],'id_evento')===[1,2],'Tus próximos planes incluye asistencia y entrada');
$pdo->exec("UPDATE Evento SET latitud=-33.9968,longitud=-58.2836 WHERE id_evento=1");
$viaje=catalogoEventos(['periodo'=>'proximos','orden'=>'cerca','lat'=>-33.9968,'lng'=>-58.2836]);
verificarCatalogo($viaje['eventos'][0]['id_evento']===1 && ciudadPerfilActual()==='Juan Lacaze','Cerca de mí usa la ubicación actual sin cambiar la ciudad guardada');
$_SESSION=[];
$p=portadaInicio('Tarariras');
verificarCatalogo(!$p['locales'] && $p['destacados'] && !$p['planes'] && !$p['afin'],'Visitante sin eventos locales tiene alternativas departamentales');
$pdo->exec("UPDATE Evento SET estado='Pendiente' WHERE id_evento NOT IN (3,4,5)");
$p=portadaInicio(null);
verificarCatalogo($p['archivo'] && array_column($p['destacados'],'id_evento')===[3] && !$p['bruno'] && !$p['cerca'],'Archivo cuando no quedan eventos próximos públicos');
$pdo->exec("UPDATE Evento SET estado='Pendiente' WHERE id_evento=3");
$p=portadaInicio(null);
verificarCatalogo(!$p['destacados'] && !$p['planes'] && $p['categorias'],'Inicio sin eventos disponibles');
echo "Inicio, catálogo, fechas, recomendaciones, ciudad, destacados, archivo, paginación y detalle correctos.\n";
