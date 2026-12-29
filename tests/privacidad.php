<?php
// Ejecutar con PHP CLI y MariaDB. Todas las escrituras se hacen en tablas temporales de esta conexión.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
session_save_path(sys_get_temp_dir());
require __DIR__.'/../src/models/eventos.php';
foreach (['PrivacidadPerfil','PerfilExtra','FotoEvento','RelacionUsuario','Evento','EventoExtra'] as $tabla) {
    $pdo->exec("CREATE TEMPORARY TABLE molde_$tabla LIKE $tabla");
    $pdo->exec("CREATE TEMPORARY TABLE $tabla LIKE molde_$tabla");
}
$pdo->exec('CREATE TEMPORARY TABLE Usuario(id_usuario INT, username TEXT, email TEXT, rol TEXT)');
$pdo->exec('CREATE TEMPORARY TABLE PerfilUsuario(id_usuario INT, ubicacion TEXT, avatar TEXT)');
$pdo->exec('CREATE TEMPORARY TABLE Asistencia(id_usuario INT, id_evento INT)');
$pdo->exec("INSERT INTO Usuario VALUES (1,'Ana','ana@example.invalid','Usuario'),(2,'Ema','ema@example.invalid','Usuario')");
$pdo->exec("INSERT INTO PerfilUsuario VALUES (1,'Carmelo','')");
$pdo->exec("INSERT INTO PerfilExtra(id_usuario,bio,intereses) VALUES(1,'Hola','Cine')");
$pdo->exec("INSERT INTO RelacionUsuario VALUES(2,1,'seguir')");
$pdo->exec("INSERT INTO Asistencia VALUES(1,1)");
$pdo->exec('CREATE TEMPORARY TABLE Categoria(id_categoria INT, nombre TEXT)');
$pdo->exec('CREATE TEMPORARY TABLE Ubicacion(id_ubicacion INT, nombre_lugar TEXT, direccion TEXT, latitud FLOAT, longitud FLOAT)');
$pdo->exec("INSERT INTO Categoria VALUES(1,'Cine')");
$pdo->exec("INSERT INTO Ubicacion VALUES(1,'Plaza','Carmelo',NULL,NULL)");
$pdo->exec("INSERT INTO Evento(id_evento,id_usuario,id_categoria,id_ubicacion,titulo,fecha,hora,estado) VALUES
    (890001,1,1,1,'Público','2026-05-10','12:00','Aprobado'),
    (890002,1,1,1,'Privado','2026-05-10','13:00','Aprobado'),
    (890003,1,1,1,'Borrador','2026-05-10','14:00','Pendiente')");
$pdo->exec("INSERT INTO EventoExtra(id_evento,visibilidad,codigo) VALUES(890002,'privado','prueba')");
$pdo->exec("INSERT INTO FotoEvento(id_evento,id_usuario,imagen) VALUES(890001,1,'ejemplo.jpg'),(890002,1,'privada.jpg')");

function solicitudPerfil(int $uid, string $accion, array $opciones=[], ?array $datos=null, int $codigo=200): array {
    global $pdo;
    $_SESSION['user_id']=$uid;
    $_SESSION['rol']='Usuario';
    $_GET=['accion'=>$accion,'id'=>1]+$opciones;
    $_SERVER['REQUEST_METHOD']=$datos===null?'GET':'POST';
    $_SERVER['HTTP_X_CSRF_TOKEN']=$_SESSION['csrf'];
    $_POST=$datos??[];
    http_response_code(200);
    ob_start();
    require __DIR__.'/../src/controllers/api.php';
    $json=json_decode(ob_get_clean(),true,512,JSON_THROW_ON_ERROR);
    if (http_response_code()!==$codigo) { throw new RuntimeException($accion.' '.json_encode($json)); }
    return $json;
}
function verificarPerfil(bool $valor,string $caso):void {
    if (!$valor) { throw new RuntimeException($caso); }
}
$publico=solicitudPerfil(0,'perfil');
$previa=solicitudPerfil(1,'perfil',['vista'=>'visitante']);
unset($previa['vistaPrevia'],$publico['vistaPrevia']);
verificarPerfil($publico===$previa,'La vista previa debe coincidir con el perfil de visitante');
verificarPerfil(array_column($publico['eventos'],'titulo')===['Público'] && !isset($publico['eventos'][0]['codigo']),'Solo eventos públicos aprobados');
verificarPerfil($publico['fotosDisponibles']===1,'Excluir fotos de eventos privados');
$galeria=solicitudPerfil(1,'actividad-perfil',['tipo'=>'fotos','vista'=>'visitante']);
verificarPerfil(count($galeria['items'])===1 && str_contains($galeria['items'][0]['imagen'],'accion=foto-evento'),'Fotos con acceso verificado');
verificarPerfil(!isset($publico['perfil']['ubicacion']) && $publico['perfil']['intereses']==='Cine','Privacidad inicial');
verificarPerfil(array_keys($publico['logros'])===['puntos','nivel','insignias'],'No filtrar asistencias, detalles o metas');
verificarPerfil(!array_intersect(['email','planes','vistos','privacidad','preferencias','bloqueados'],array_keys($publico)),'Datos siempre privados');
solicitudPerfil(2,'actividad-perfil',['tipo'=>'vistos'],null,403);
solicitudPerfil(1,'actividad-perfil',['tipo'=>'vistos','vista'=>'visitante'],null,403);
solicitudPerfil(1,'privacidad',[],['ciudad'=>true],400);
$oculto=array_fill_keys(array_keys(PRIVACIDAD_INICIAL),false);
solicitudPerfil(1,'privacidad',[],$oculto);
verificarPerfil(privacidadPerfil(1)===$oculto,'Persistencia de las ocho preferencias');
$otro=solicitudPerfil(2,'perfil');
verificarPerfil(!$otro['logros'] && !isset($otro['perfil']['intereses']) && !isset($otro['fotosDisponibles']),'Estadísticas ocultas');
verificarPerfil(!$otro['perfil']['permiteSeguir'] && $otro['perfil']['siguiendo'],'Se mantienen seguidores existentes');
solicitudPerfil(2,'seguir',[],['activo'=>false]);
solicitudPerfil(2,'seguir',[],['activo'=>true],403);
solicitudPerfil(2,'actividad-perfil',['tipo'=>'fotos'],null,403);
solicitudPerfil(2,'foto-evento',[],null,404);
verificarPerfil(!consulta('SELECT 1 FROM FotoEvento f WHERE '.condicionFotosVisibles())->fetchColumn(),'Galería oculta');
verificarPerfil(!in_array(1,array_column(rankingComunidad(),'id_usuario')),'Exclusión del ranking');
$datos=array_replace($oculto,['ciudad'=>true,'ranking'=>true,'asistencias'=>true]);
solicitudPerfil(1,'privacidad',[],$datos);
$propio=solicitudPerfil(1,'perfil');
verificarPerfil(isset($propio['email'],$propio['logros']['metas'],$propio['vistos'],$propio['planes']) && $propio['privacidad']===$datos,'El titular conserva su actividad');
$otro=solicitudPerfil(2,'perfil');
verificarPerfil($otro['perfil']['ubicacion']==='Carmelo' && $otro['logros']===['asistencias'=>1],'Preferencias independientes');
$ranking=rankingComunidad();
verificarPerfil((int)$ranking[0]['id_usuario']===1 && $ranking[0]['puntos']===null,'Posición sin puntaje');
$pdo->exec("INSERT INTO RelacionUsuario VALUES(1,2,'bloquear')");
solicitudPerfil(2,'perfil',[],null,404);
echo "Privacidad, vista previa, actividad, fotos, seguimiento y ranking correctos.\n";
