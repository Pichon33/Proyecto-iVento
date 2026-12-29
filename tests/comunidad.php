<?php
// Solo tablas temporales. No se agregan usuarios ni grupos en la base real.
if (PHP_SAPI!=='cli') { http_response_code(404); exit; }
ob_start();
session_save_path(sys_get_temp_dir());
require __DIR__.'/../src/models/eventos.php';
foreach (['Usuario','PerfilUsuario','PerfilExtra','PrivacidadPerfil','RelacionUsuario','Asistencia','FotoEvento',
    'Grupo','GrupoEstilo','MiembroGrupo','GrupoEvento','Participacion','Evento','EventoExtra','EventoFavorito',
    'Ubicacion','Categoria','Recorrido','Valoracion','Colaborador','Invitacion','Notificacion'] as $tabla) {
    $pdo->exec("CREATE TEMPORARY TABLE molde_$tabla LIKE $tabla");
    $pdo->exec("CREATE TEMPORARY TABLE $tabla LIKE molde_$tabla");
}
function comprobarSocial(bool $condicion,string $nombre): void {
    if (!$condicion) { throw new LogicException($nombre); }
    echo "OK $nombre\n";
}
function pedirSocial(int $usuario,string $accion='comunidad',int $id=0,?array $entrada=null,int $esperado=200): array {
    global $pdo;
    $_SESSION['user_id']=$usuario;
    $_SESSION['username']='Prueba';
    $_SESSION['rol']='Usuario';
    $_GET=compact('accion','id');
    $_POST=$entrada??[];
    $_SERVER['REQUEST_METHOD']=$entrada===null?'GET':'POST';
    $_SERVER['HTTP_X_CSRF_TOKEN']=$_SESSION['csrf'];
    http_response_code(200);
    ob_start();
    require __DIR__.'/../src/controllers/api.php';
    $datos=json_decode(ob_get_clean(),true,512,JSON_THROW_ON_ERROR);
    if (http_response_code()!==$esperado) { throw new LogicException($accion.' '.($datos['error']??http_response_code())); }
    return $datos;
}
for ($i=1;$i<=14;$i++) {
    consulta("INSERT INTO Usuario(id_usuario,username,email,password) VALUES(?,?,?,'!')",[$i,sprintf('Usuario %02d',$i),$i.'@example.invalid']);
}
consulta("INSERT INTO PerfilExtra(id_usuario,intereses) VALUES (2,'Cine')");
consulta("INSERT INTO PerfilUsuario(id_usuario,ubicacion) VALUES (2,'Carmelo')");
consulta("INSERT INTO PrivacidadPerfil(id_usuario,intereses,puntos,insignias) VALUES(2,0,0,0)");
consulta("INSERT INTO Categoria(id_categoria,nombre) VALUES(1,'Cine')");
consulta("INSERT INTO Ubicacion(id_ubicacion,nombre_lugar,direccion) VALUES(1,'Plaza','Carmelo')");
foreach ([1,2,3] as $n) {
    consulta("INSERT INTO Evento(id_evento,titulo,fecha,hora,id_usuario,id_categoria,id_ubicacion,estado) VALUES(?,'Estreno',?,'20:00',2,1,1,?)",[$n,date('Y-m-d',time()+86400),$n===3?'Pendiente':'Aprobado']);
}
consulta("INSERT INTO EventoExtra(id_evento,visibilidad) VALUES(2,'privado')");
pedirSocial(0,'comunidad',0,null,401);
pedirSocial(1,'seguir',2,['activo'=>true]);
$d=pedirSocial(1);
$p=$d['personas'][0];
comprobarSocial(!array_intersect(['ciudad','intereses','puntos','nivel','insignias'],array_keys($p)) && $p['siguiendo'],'Perfil sin datos ocultos');
comprobarSocial(count($d['feed'])===1 && pedirSocial(2)['personas'][0]['meSigue'],'Seguimiento y eventos públicos');
$r=pedirSocial(14)['ranking'];
comprobarSocial(count($r)===11 && end($r)['puesto']===14 && $r[0]['puntos']===null,'Puesto propio fuera del top y puntos ocultos');
pedirSocial(1,'grupo',0,['nombre'=>'Inválido','icono'=>'otro'],400);
pedirSocial(1,'grupo',0,['nombre'=>'Privado','evento'=>2],404);
comprobarSocial(!pedirSocial(1)['grupos'],'Creación con evento inválido se revierte');
$g=pedirSocial(1,'grupo',0,['nombre'=>'Paseo','color'=>'verde','evento'=>1])['id'];
$grupo=pedirSocial(1)['grupos'][0];
comprobarSocial($grupo['color']==='verde' && isset($grupo['eventos'][1]),'Estilo y plan inicial');
pedirSocial(2,'grupo-unir',0,['codigo'=>$grupo['codigo']]);
pedirSocial(2,'grupo-codigo',$g,[],403);
pedirSocial(2,'grupo-eliminar',$g,[],403);
pedirSocial(2,'grupo-evento',2,['grupo'=>$g],400);
pedirSocial(3,'grupo-evento',1,['grupo'=>$g],403);
pedirSocial(1,'grupo-salir',$g,[],400);
pedirSocial(2,'participar',1,['estado'=>'voy']);
comprobarSocial(pedirSocial(1)['grupos'][0]['eventos'][1]===1,'Miembros que van al evento y permisos');
pedirSocial(1,'grupo-codigo',$g,[]);
pedirSocial(3,'grupo-unir',0,['codigo'=>$grupo['codigo']],400);
$codigo=pedirSocial(1)['grupos'][0]['codigo'];
pedirSocial(1,'grupo-expulsar',$g,['usuario'=>2]);
pedirSocial(2,'grupo-unir',0,['codigo'=>$codigo],400);
comprobarSocial(!pedirSocial(2)['grupos'],'Quitar integrante invalida su código');
pedirSocial(3,'grupo-unir',0,['codigo'=>pedirSocial(1)['grupos'][0]['codigo']]);
pedirSocial(1,'grupo-transferir',$g,['usuario'=>3]);
pedirSocial(1,'grupo-editar',$g,['nombre'=>'Otro'],403);
pedirSocial(1,'grupo-salir',$g,[]);
pedirSocial(3,'grupo-editar',$g,['nombre'=>'Otro']);
pedirSocial(3,'grupo-quitar-evento',$g,['evento'=>1]);
comprobarSocial(!pedirSocial(1)['grupos'] && !pedirSocial(3)['grupos'][0]['eventos'],'Transferencia, salida y retiro del plan');
pedirSocial(3,'grupo-eliminar',$g,[]);
pedirSocial(1,'bloquear',2,['activo'=>true]);
comprobarSocial(!pedirSocial(3)['grupos'] && !pedirSocial(1)['eventos'],'Eliminación y bloqueo');
