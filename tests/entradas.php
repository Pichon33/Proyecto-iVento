<?php
// Prueba de la API y avisos en tablas temporales de esta conexión.
if (PHP_SAPI!=='cli') { http_response_code(404); exit; }
ob_start();
session_save_path(sys_get_temp_dir());
require __DIR__.'/../src/models/eventos.php';
require __DIR__.'/../src/models/entradas.php';
foreach (['Usuario','PerfilUsuario','PerfilExtra','RelacionUsuario','Asistencia','Participacion','Evento','EventoExtra',
    'EventoFavorito','Ubicacion','Categoria','Recorrido','Valoracion','Colaborador','ActividadEquipo','Invitacion','Notificacion','Entrada','Cupon','CanjeCupon','VisitaEvento','FotoEvento','PrivacidadPerfil','Comentario'] as $tabla) {
    $pdo->exec("CREATE TEMPORARY TABLE molde_$tabla LIKE $tabla");
    $pdo->exec("CREATE TEMPORARY TABLE $tabla LIKE molde_$tabla");
}
function pruebaEntrada(bool $ok,string $mensaje): void {
    if (!$ok) { throw new LogicException($mensaje); }
    echo "OK $mensaje\n";
}
function apiEntrada(int $usuario,string $accion,int $evento,?array $payload=null,int $esperado=200): array {
    global $pdo;
    $_SESSION['user_id']=$usuario;
    $_SESSION['rol']='Usuario';
    $_GET=['id'=>$evento,'accion'=>$accion];
    $_POST=$payload??[];
    $_SERVER['REQUEST_METHOD']=$payload===null?'GET':'POST';
    $_SERVER['HTTP_X_CSRF_TOKEN']=$_SESSION['csrf'];
    http_response_code(200);
    ob_start();
    require __DIR__.'/../src/controllers/api.php';
    $respuesta=json_decode(ob_get_clean(),true,512,JSON_THROW_ON_ERROR);
    pruebaEntrada(http_response_code()===$esperado,$accion.' '.$esperado.' evento '.$evento);
    return $respuesta;
}
foreach ([1,2,3] as $id) {
    consulta("INSERT INTO Usuario(id_usuario,username,email,password) VALUES(?,?,?,'!')",[$id,"Usuario $id","u$id@example.invalid"]);
}
consulta("INSERT INTO Categoria(id_categoria,nombre) VALUES(1,'Cine')");
consulta("INSERT INTO Ubicacion(id_ubicacion,nombre_lugar,direccion) VALUES(1,'Plaza','Carmelo')");
$hoy=date('Y-m-d');
$ayer=date('Y-m-d',strtotime('yesterday'));
$manana=date('Y-m-d',strtotime('tomorrow'));
foreach ([1=>$hoy,2=>$ayer,3=>$manana,4=>$ayer,5=>$manana,6=>$ayer] as $i=>$dia) {
    consulta("INSERT INTO Evento(id_evento,titulo,fecha,hora,fecha_fin,hora_fin,id_usuario,id_categoria,id_ubicacion,estado)
        VALUES(?,'Prueba',?,'14:00',?,?,1,1,1,?)",[$i,$dia,$i===4?$manana:null,$i===4?'18:30':null,$i===5?'Pendiente':'Aprobado']);
    if ($i!==1) { consulta("INSERT INTO Entrada(id_usuario,id_evento,token,importe,modo) VALUES(2,?,?,0,'gratis')",[$i,"prueba-$i"]); }
}
consulta("INSERT INTO EventoExtra(id_evento,cancelado) VALUES(3,1)");
consulta("UPDATE Entrada SET usada=? WHERE id_evento=6",[date('Y-m-d H:i:s')]);
apiEntrada(0,'entradas',0,null,401);
apiEntrada(2,'entrada',1,[]);
$entradas=apiEntrada(2,'entradas',0)['entradas'];
$porId=array_column($entradas,null,'id_evento');
foreach ([1=>'hoy',2=>'vencida',3=>'cancelada',4=>'hoy',5=>'inactiva',6=>'usada'] as $i=>$situacion) {
    pruebaEntrada($porId[$i]['situacion']===$situacion && isset($porId[$i]['token'])===($situacion==='hoy'),$situacion.' y disponibilidad del código');
}
pruebaEntrada(entradasParaHoy(2)===2,'Hoy incluye el evento de varios días');
apiEntrada(3,'entradas',1,null,404);
$token='ivento:'.$porId[1]['token'];
apiEntrada(2,'validar-entrada',1,['token'=>$token],403);
foreach ([2,3,5,6] as $i) { apiEntrada(1,'validar-entrada',$i,['token'=>"prueba-$i"],400); }
apiEntrada(0,'estadisticas',1,null,401);
apiEntrada(2,'estadisticas',1,null,403);
apiEntrada(0,'control-acceso',1,null,401);
apiEntrada(2,'control-acceso',1,null,403);
apiEntrada(2,'asistentes',1,null,403);
consulta("INSERT INTO Colaborador(id_usuario,id_evento) VALUES(3,1)");
consulta("INSERT INTO Participacion(id_usuario,id_evento,estado) VALUES(3,1,'espera')");
consulta("INSERT INTO Asistencia(id_usuario,id_evento,distancia_m) VALUES(2,1,30)");
$puerta=apiEntrada(3,'control-acceso',1);
pruebaEntrada(count($puerta['personas'])===2 && !str_contains(json_encode($puerta),$porId[1]['token']),'Incluye titulares sin respuesta y lista de espera sin exponer códigos');
pruebaEntrada(!$puerta['personas'][0]['ingreso'] && $puerta['personas'][0]['confirmado'],'Geolocalización no equivale a validar en puerta');
$ajena=apiEntrada(1,'validar-entrada',1,['token'=>'prueba-4'],400);
pruebaEntrada(!$ajena['usada'],'Código de otro evento rechazado');
$validada=apiEntrada(3,'validar-entrada',1,['token'=>$token]);
pruebaEntrada($validada['titular']['username']==='Usuario 2' && $validada['titular']['ingreso'],'El colaborador registra titular y hora');
$repetida=apiEntrada(1,'validar-entrada',1,['token'=>$token],400);
pruebaEntrada(str_contains($repetida['error'],date('d/m/Y · H:i:s',strtotime($validada['titular']['ingreso']))),'Hora original legible en la segunda lectura');
pruebaEntrada($repetida['usada'] && !isset($repetida['titular']),'Diferencia una entrada usada de un código inválido');
$puerta=apiEntrada(1,'control-acceso',1);
pruebaEntrada(count(array_filter(array_column($puerta['personas'],'ingreso')))===1,'Un único ingreso tras dos lecturas');
// Totales y series independientes. No deben filtrarse credenciales ni aportes ocultos.
consulta("INSERT INTO VisitaEvento(id_evento,visitante,dia) VALUES(1,'a',?),(1,'b',?),(1,'a',?),(2,'b',?),(1,'c',?)",[$hoy,$hoy,$ayer,$hoy,$manana]);
consulta("INSERT INTO Valoracion(id_usuario,id_evento,estrellas) VALUES(2,1,4),(3,1,5)");
consulta("INSERT INTO Cupon(id_evento,codigo,descuento,max_usos,usos,vence) VALUES(1,'PROMO',10,1,1,NULL),(1,'VIEJO',5,NULL,0,?),(1,'FIESTA',15,NULL,0,NULL)",[$ayer]);
consulta("INSERT INTO Comentario(id_usuario,id_evento,texto,visible) VALUES(2,1,'Oculto',0),(3,1,'Visible',1)");
consulta("INSERT INTO FotoEvento(id_usuario,id_evento,imagen,visible) VALUES(2,1,'archivo.jpg',1),(3,1,'privada.jpg',0)");
consulta("INSERT INTO PrivacidadPerfil(id_usuario,fotos) VALUES(2,0)");
$zona=consulta('SELECT @@session.time_zone')->fetchColumn();
$datos=apiEntrada(3,'estadisticas',1);
pruebaEntrada($datos['hoy']===$hoy && !isset($datos['actividad']['visitas'][$manana]) && $zona===consulta('SELECT @@session.time_zone')->fetchColumn(),'El informe cierra en la fecha de Uruguay y restaura la zona de la conexión');
pruebaEntrada($datos['visitas']===3 && $datos['actividad']['visitas'][$hoy]==2,'Visitas diarias por evento');
pruebaEntrada($datos['entradas']['cantidad']===1 && $datos['entradas']['validadas']===1 && count($datos['actividad']['ingresos'])===1,'Emisiones y validaciones separadas');
pruebaEntrada($datos['puntuaciones'][5]==1 && $datos['puntuaciones'][4]==1 && $datos['participacion'][0]['estado']==='espera','Valoraciones y espera');
pruebaEntrada(array_column($datos['cupones'],'estado')===['Agotado','Activo','Vencido'],'Cupones activos, agotados y vencidos');
pruebaEntrada(!str_contains(json_encode($datos),$porId[1]['token']) && !$datos['fotos'] && array_column($datos['comentarios'],'texto')===['Visible'],'Respeta moderación, privacidad de fotos y códigos de entrada');
consulta('DELETE FROM Colaborador WHERE id_usuario=3 AND id_evento=1');
apiEntrada(3,'estadisticas',1,null,403);
apiEntrada(3,'control-acceso',1,null,403);
// La administración y los canjes comparten las reglas de estado, dentro de tablas temporales.
consulta("UPDATE Evento SET precio_uyu=450.50 WHERE id_evento=1");
apiEntrada(0,'cupones',1,null,401);
apiEntrada(3,'cupones',1,null,403);
$nuevo=['codigo'=>'verano','descuento'=>25,'max_usos'=>2];
apiEntrada(2,'cupon',1,$nuevo,403);
apiEntrada(1,'cupon',1,$nuevo+['vence'=>$ayer.'T09:00'],400);
apiEntrada(1,'cupon',1,array_replace($nuevo,['descuento'=>101]),400);
$listado=apiEntrada(1,'cupon',1,$nuevo)['cupones'];
$ref=['id_cupon'=>array_column($listado,'id','codigo')['VERANO']];
apiEntrada(1,'cupon',1,$nuevo,409);
apiEntrada(1,'editar-cupon',2,$ref+$nuevo,404);
apiEntrada(1,'pausar-cupon',1,$ref+['pausado'=>true]);
apiEntrada(3,'entrada',1,['cupon'=>'VERANO'],400);
apiEntrada(3,'entrada',1,['cupon'=>'VIEJO'],400);
apiEntrada(3,'entrada',1,['cupon'=>'PROMO'],400);
apiEntrada(1,'pausar-cupon',1,$ref+['pausado'=>false]);
apiEntrada(3,'entrada',1,['cupon'=>'Verano']);
apiEntrada(3,'entrada',1,['cupon'=>'VERANO']);
$historial=consulta('SELECT * FROM CanjeCupon')->fetchAll(PDO::FETCH_ASSOC);
pruebaEntrada(count($historial)===1 && $historial[0]['codigo']==='VERANO' && (float)$historial[0]['importe']===337.88,'Un único canje con redondeo de centésimos');
$editado=$ref+['codigo'=>'OTRO','descuento'=>100,'max_usos'=>2];
apiEntrada(1,'editar-cupon',1,$editado);
apiEntrada(1,'entrada',1,['cupon'=>'OTRO']);
apiEntrada(1,'editar-cupon',1,array_replace($editado,['max_usos'=>1]),400);
$informe=apiEntrada(1,'estadisticas',1)['cupones'][0];
pruebaEntrada($informe['codigo']==='OTRO' && $informe['estado']==='Agotado' && $informe['usos']==2 && $informe['utilizacion']==100 && (float)$informe['ahorro']===563.12,'Editar preserva el descuento original y el nuevo canje del 100%');
$usada=apiEntrada(2,'entradas',1)['entradas'][0];
pruebaEntrada(!isset($usada['token']) && $usada['situacion']==='usada' && entradasParaHoy(2)===1,'El QR validado desaparece y cambia el indicador');
consulta("INSERT INTO Participacion(id_usuario,id_evento,estado) VALUES(2,4,'voy')");
consulta("INSERT INTO Entrada(id_usuario,id_evento,token,importe,modo) VALUES(3,4,'otro',0,'gratis')");
$_SESSION['user_id']=1;
$antes=obtenerEvento(4);
consulta("UPDATE Evento SET hora='17:30:00' WHERE id_evento=4");
avisarEdicionEvento($antes);
pruebaEntrada((int)consulta("SELECT COUNT(*) FROM Notificacion WHERE id_evento=4 AND texto LIKE '%17:30%'")->fetchColumn()===2,'Cambio de horario sin duplicar al participante');
apiEntrada(1,'cancelar',4,['cancelado'=>true]);
pruebaEntrada((int)consulta("SELECT COUNT(*) FROM Notificacion WHERE id_evento=4 AND texto LIKE '%cancelado%'")->fetchColumn()===2,'Cancelación llega también a titulares sin participación');
