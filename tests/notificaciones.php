<?php
// Cada tabla usada por la API se sustituye por una tabla temporal de la conexión de prueba.
if (PHP_SAPI!=='cli') { http_response_code(404); exit; }
ob_start();
session_save_path(sys_get_temp_dir());
require __DIR__.'/../src/models/eventos.php';
require __DIR__.'/../src/models/notificaciones.php';
foreach (['Usuario','PerfilUsuario','PerfilExtra','RelacionUsuario','Evento','EventoExtra','Notificacion',
    'Colaborador','Invitacion','Entrada','AvisoGuardado','Participacion','Comentario','CorreoPendiente'] as $tabla) {
    $pdo->exec("CREATE TEMPORARY TABLE molde_$tabla LIKE $tabla");
    $pdo->exec("CREATE TEMPORARY TABLE $tabla LIKE molde_$tabla");
}
function verificarAviso(bool $ok,string $texto): void {
    if (!$ok) throw new LogicException($texto);
    echo "OK $texto\n";
}
function pedirAvisos(int $usuario=1,string $accion='notificaciones',int $id=0,?array $payload=null,array $filtros=[],int $codigo=200): array {
    global $pdo;
    $_SESSION['user_id']=$usuario;
    $_SESSION['rol']='Usuario';
    $_SESSION['username']='Usuario '.$usuario;
    $_GET=['id'=>$id,'accion'=>$accion]+$filtros;
    $_POST=$payload??[];
    $_SERVER['REQUEST_METHOD']=$payload===null?'GET':'POST';
    $_SERVER['HTTP_X_CSRF_TOKEN']=$_SESSION['csrf'];
    http_response_code(200);
    ob_start();
    require __DIR__.'/../src/controllers/api.php';
    $r=json_decode(ob_get_clean(),true,512,JSON_THROW_ON_ERROR);
    if (http_response_code()!==$codigo) throw new RuntimeException($accion.' '.http_response_code().' '.json_encode($r));
    return $r;
}
foreach ([1,2] as $uid) {
    consulta("INSERT INTO Usuario(id_usuario,username,email,password) VALUES(?,?,?,'!')",[$uid,"Usuario $uid","u$uid@example.invalid"]);
}
consulta("INSERT INTO Evento(id_evento,titulo,fecha,hora,id_usuario,id_categoria,id_ubicacion,estado)
    VALUES(1,'Festival',CURDATE(),'21:00',2,1,1,'Aprobado')");
consulta("INSERT INTO Comentario(id_usuario,id_evento,texto) VALUES(2,1,'Prueba')");
$comentario=(int)$pdo->lastInsertId();
pedirAvisos(0,codigo:401);
pedirAvisos(filtros:['vista'=>'inventada'],codigo:400);
for ($i=1;$i<=86;$i++) notificar(1,'social','Prueba '.$i);
consulta("INSERT INTO Notificacion(id_usuario,tipo,texto,id_evento) VALUES(1,'cambios','Tu entrada está disponible: Festival',1)");
notificar(1,'social','Usuario 2 comenzó a seguirte.',null,null,'seguidores',2);
notificar(1,'comentarios','Usuario 2 comentó en Festival',1,null,'comentarios',2,$comentario);
$id=(int)$pdo->lastInsertId();
$d=pedirAvisos();
verificarAviso(count($d['notificaciones'])===20 && $d['avisos']===89 && $d['totales']['todas']===89,'Primera página y totales');
verificarAviso($d['notificaciones'][0]['comentario']==$comentario && $d['notificaciones'][1]['actor']==2,'Enlaces con identificadores');
$ids=[];
do {
    $ids=array_merge($ids,array_column($d['notificaciones'],'id'));
    if (!$d['mas']) break;
    $d=pedirAvisos(filtros:['antes'=>end($ids)]);
} while (count($ids)<120);
verificarAviso(count(array_unique($ids))===89 && count($ids)===89,'Paginación sin repeticiones más allá de 80 avisos');
verificarAviso(count(pedirAvisos(filtros:['modo'=>'campana'])['notificaciones'])===5,'Cinco avisos en la campana');
verificarAviso(count(pedirAvisos(filtros:['vista'=>'entradas'])['notificaciones'])===1,'Entrada antigua en su filtro');
verificarAviso(!(int)pedirAvisos(filtros:['vista'=>'entradas'])['notificaciones'][0]['qr_disponible'],'Sin QR para avisos sin entrada');
consulta("INSERT INTO Entrada(id_usuario,id_evento,token,modo,importe) VALUES(1,1,'prueba','gratis',0)");
verificarAviso((int)pedirAvisos(filtros:['vista'=>'entradas'])['notificaciones'][0]['qr_disponible']===1,'Ofrece QR si la entrada está activa');
consulta('UPDATE Entrada SET usada=NOW()');
verificarAviso((int)pedirAvisos(filtros:['vista'=>'entradas'])['notificaciones'][0]['qr_disponible']===0,'Una entrada usada abre el detalle');
verificarAviso(count(pedirAvisos(filtros:['q'=>'Festival'])['notificaciones'])===2,'Búsqueda por evento');
pedirAvisos(2,'leer',$id,[]);
verificarAviso(totalSinLeer(1)===89,'No lee avisos ajenos');
pedirAvisos(1,'leer',$id,[]);
verificarAviso(totalSinLeer(1)===88,'Marcar como leída');
foreach (['no-leer'=>89,'archivar'=>88,'recuperar'=>89,'eliminar'=>88,'deshacer'=>89] as $op=>$cuenta) {
    $resultado=pedirAvisos(1,'gestionar-aviso',$id,['operacion'=>$op]);
    verificarAviso($resultado['avisos']===$cuenta,$op);
    if ($op==='archivar') verificarAviso(count(pedirAvisos(filtros:['vista'=>'archivo'])['notificaciones'])===1,'Bandeja de archivo');
}
pedirAvisos(1,'leer',0,[]);
verificarAviso(pedirAvisos(filtros:['modo'=>'contador'])['avisos']===0,'Marcar todas');
consulta("UPDATE Evento SET estado='Pendiente' WHERE id_evento=1");
verificarAviso(pedirAvisos()['notificaciones'][0]['clase']==='inaccesible','Protege el evento en revisión');
consulta("INSERT INTO RelacionUsuario(origen,destino,tipo) VALUES(1,2,'bloquear')");
verificarAviso(pedirAvisos()['notificaciones'][1]['actor']===null,'Respeta bloqueo de perfiles');
$p=preferenciasAvisos(1);
$p['silenciados']=['seguidores'];
pedirAvisos(1,'preferencias-avisos',0,$p);
notificar(1,'social','Seguidor',null,null,'seguidores',2);
notificar(1,'social','Colaboración',null,null,'colaboracion');
verificarAviso(totalSinLeer(1)===1,'Silenciar solo un tipo');
verificarAviso((int)consulta('SELECT COUNT(*) FROM CorreoPendiente')->fetchColumn()===0,'No se preparan correos');
ob_end_flush();
